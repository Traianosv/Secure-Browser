import React, { useRef, useEffect, useCallback, forwardRef, useImperativeHandle } from 'react';
import type { Tab, BrowserViewHandle } from '../types';
import { usePrivacyStore } from '../stores/privacyStore';

// ─── Props ────────────────────────────────────────────────────────────────────
interface BrowserViewProps {
  tabs: Tab[];
  activeTabId: string;
  onTabUpdate: (id: string, updates: Partial<Tab>) => void;
}

// ─── Component ────────────────────────────────────────────────────────────────
const BrowserView = forwardRef<BrowserViewHandle, BrowserViewProps>(
  function BrowserView({ tabs, activeTabId, onTabUpdate }, ref) {
    // Map of tab ID → webview DOM element
    const webviewRefs = useRef(new Map<string, ElectronWebviewElement>());

    // Track which tabs have been rendered (lazy rendering)
    const renderedTabs = useRef(new Set<string>());

    // Mark active tab for lazy rendering
    renderedTabs.current.add(activeTabId);

    // ── Expose imperative methods to parent ──────────────────────────────
    useImperativeHandle(ref, () => ({
      goBack: () => {
        const wv = webviewRefs.current.get(activeTabId);
        if (wv?.canGoBack()) wv.goBack();
      },
      goForward: () => {
        const wv = webviewRefs.current.get(activeTabId);
        if (wv?.canGoForward()) wv.goForward();
      },
      reload: () => {
        const wv = webviewRefs.current.get(activeTabId);
        if (wv) {
          if (wv.isLoading()) wv.stop();
          else wv.reload();
        }
      },
      stop: () => {
        const wv = webviewRefs.current.get(activeTabId);
        if (wv) wv.stop();
      },
      loadURL: (url: string) => {
        const wv = webviewRefs.current.get(activeTabId);
        if (wv) {
          try {
            wv.loadURL(url);
          } catch (err) {
            console.error('[BrowserView] loadURL error:', err);
          }
        }
      },
    }), [activeTabId]);

    // ── Attach webview event listeners ───────────────────────────────────
    const attachListeners = useCallback(
      (tabId: string, el: ElectronWebviewElement) => {
        const onStartLoading = () => {
          onTabUpdate(tabId, { isLoading: true });
        };

        const onStopLoading = async () => {
          onTabUpdate(tabId, { isLoading: false });
          
          // Scan for blocks after every page load
          try {
            const webview = el as any;
            const content = await webview.executeJavaScript('document.body.innerText');
            const result = await (window.electronAPI.threat as any).scan(content);
            if (result) {
              onTabUpdate(tabId, {
                isBlocked: true,
                warnings: [
                  ...((tabs.find(t => t.id === tabId)?.warnings) || []),
                  {
                    id: `block-${Date.now()}`,
                    severity: 'critical',
                    message: 'Your anonymity tool has been detected',
                    detail: 'This site is blocking access from Tor exit nodes.'
                  }
                ]
              });
              // Auto switch route
              window.dispatchEvent(new CustomEvent('toast:warning', { detail: { type: 'blocked' } }));
            }
          } catch (e) {}
        };

        const onTitleUpdated = (e: any) => {
          onTabUpdate(tabId, { title: e.title || 'Untitled' });
        };

        const onDidNavigate = (e: any) => {
          const url = e.url || '';
          onTabUpdate(tabId, {
            url,
            isSecure: url.startsWith('https://'),
          });
        };

        const onDidNavigateInPage = (e: any) => {
          if (e.isMainFrame) {
            const url = e.url || '';
            onTabUpdate(tabId, {
              url,
              isSecure: url.startsWith('https://'),
            });
          }
        };

        const onDidStartNavigation = (e: any) => {
          if (e.isMainFrame) {
            const url = e.url || '';
            // HTTPS Enforcement
            if (url.startsWith('http://') && !url.includes('localhost') && !url.includes('127.0.0.1')) {
              el.stop();
              const secureUrl = url.replace('http://', 'https://');
              // Give react a tick to let the stop propagate
              setTimeout(() => {
                el.loadURL(secureUrl);
              }, 50);
              
              // We'll mark this tab as having attempted an upgrade
              // If it fails (did-fail-load), we show a banner.
              el.dataset.attemptedHttpsUpgrade = secureUrl;
            }
          }
        };

        const onDidFailLoad = (e: any) => {
          if (e.isMainFrame && el.dataset.attemptedHttpsUpgrade === e.validatedURL) {
            // Upgrade failed. Show a banner.
            const httpUrl = e.validatedURL.replace('https://', 'http://');
            onTabUpdate(tabId, {
              httpsErrorUrl: httpUrl,
              warnings: [
                ...((tabs.find(t => t.id === tabId)?.warnings) || []),
                {
                  id: `https-fail-${Date.now()}`,
                  severity: 'critical',
                  message: 'Insecure Connection',
                  detail: 'HTTPS is not supported. Connection is not encrypted.',
                }
              ]
            });
            delete el.dataset.attemptedHttpsUpgrade;
          }
        };

        const onIpcMessage = (e: any) => {
          if (e.channel === 'mistake:login') {
            const warningId = `login-${Date.now()}`;
            onTabUpdate(tabId, {
              warnings: [
                ...((tabs.find(t => t.id === tabId)?.warnings) || []),
                {
                  id: warningId,
                  severity: 'critical',
                  message: 'Login Detected',
                  detail: 'Forms requiring passwords may reveal your true identity.'
                }
              ]
            });
            
            // Global store update
            const store = usePrivacyStore.getState();
            store.setLoggedIntoSite(true);
            store.addWarning({
              type: 'LOGIN',
              message: 'Login interface detected on site',
              timestamp: Date.now()
            });
            
            window.dispatchEvent(new CustomEvent('toast:warning', { detail: { type: 'login' } }));
          }

          if (e.channel === 'mistake:personal-data') {
            const warningId = `data-${Date.now()}`;
            onTabUpdate(tabId, {
              warnings: [
                ...((tabs.find(t => t.id === tabId)?.warnings) || []),
                {
                  id: warningId,
                  severity: 'critical',
                  message: 'Personal Data Detected',
                  detail: 'Exposing personal data severely risks your anonymity.'
                }
              ]
            });

            // Global store update
            usePrivacyStore.getState().addWarning({
              type: 'PII',
              message: 'Potential personal data entered in form',
              timestamp: Date.now()
            });

            window.dispatchEvent(new CustomEvent('toast:warning', { detail: { type: 'data' } }));
          }

          if (e.channel === 'tracker:blocked') {
            const store = usePrivacyStore.getState();
            store.setBlockedTrackerCount(store.blockedTrackerCount + 1);
          }
        };

        el.addEventListener('did-start-loading', onStartLoading);
        el.addEventListener('did-stop-loading', onStopLoading);
        el.addEventListener('page-title-updated', onTitleUpdated);
        el.addEventListener('did-navigate', onDidNavigate);
        el.addEventListener('did-navigate-in-page', onDidNavigateInPage);
        el.addEventListener('did-start-navigation', onDidStartNavigation);
        el.addEventListener('did-fail-load', onDidFailLoad);
        el.addEventListener('ipc-message', onIpcMessage);

        // Return cleanup
        return () => {
          el.removeEventListener('did-start-loading', onStartLoading);
          el.removeEventListener('did-stop-loading', onStopLoading);
          el.removeEventListener('page-title-updated', onTitleUpdated);
          el.removeEventListener('did-navigate', onDidNavigate);
          el.removeEventListener('did-navigate-in-page', onDidNavigateInPage);
          el.removeEventListener('did-start-navigation', onDidStartNavigation);
          el.removeEventListener('did-fail-load', onDidFailLoad);
          el.removeEventListener('ipc-message', onIpcMessage);
        };
      },
      [onTabUpdate, tabs],
    );

    // ── Ref callback to register webview elements ────────────────────────
    const setWebviewRef = useCallback(
      (tabId: string) => (el: HTMLElement | null) => {
        if (el) {
          const wv = el as ElectronWebviewElement;
          if (!webviewRefs.current.has(tabId)) {
            webviewRefs.current.set(tabId, wv);
            // Attach listeners after the element is in the DOM
            requestAnimationFrame(() => attachListeners(tabId, wv));
          }
        } else {
          webviewRefs.current.delete(tabId);
        }
      },
      [attachListeners],
    );

    // Clean up refs for removed tabs
    useEffect(() => {
      const currentIds = new Set(tabs.map((t) => t.id));
      for (const id of webviewRefs.current.keys()) {
        if (!currentIds.has(id)) {
          webviewRefs.current.delete(id);
          renderedTabs.current.delete(id);
        }
      }
    }, [tabs]);

    return (
      <div className="flex-1 relative bg-background overflow-hidden">
        {tabs.map((tab) => {
          // Only render webview for tabs that have been activated
          if (!renderedTabs.current.has(tab.id)) return null;

          return (
            <div
              key={`${tab.id}-${tab.identity?.partition || 'default'}`}
              className="absolute inset-0 flex flex-col"
              style={{
                display: tab.id === activeTabId ? 'flex' : 'none',
              }}
            >
              {tab.httpsErrorUrl && (
                <div className="flex-none bg-danger text-text px-4 py-3 flex items-center justify-between shadow-md z-10 animate-in slide-in-from-top-2 relative">
                  <div className="flex items-center gap-3">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                      <line x1="12" y1="9" x2="12" y2="13" />
                      <line x1="12" y1="17" x2="12.01" y2="17" />
                    </svg>
                    <div className="flex flex-col">
                      <span className="font-semibold text-sm">Secure connection failed</span>
                      <span className="text-xs opacity-90">This website does not support HTTPS. Proceeding may expose your data.</span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      className="px-3 py-1.5 text-xs font-semibold rounded-md hover:bg-white/10 transition-colors"
                      onClick={() => {
                        onTabUpdate(tab.id, { httpsErrorUrl: undefined });
                        webviewRefs.current.get(tab.id)?.goBack();
                      }}
                    >
                      Go Back
                    </button>
                    <button
                      className="px-3 py-1.5 bg-black/20 hover:bg-black/30 rounded-md text-xs font-semibold transition-colors"
                      onClick={() => {
                        const wv = webviewRefs.current.get(tab.id);
                        if (wv && tab.httpsErrorUrl) {
                          wv.loadURL(tab.httpsErrorUrl);
                        }
                        onTabUpdate(tab.id, { httpsErrorUrl: undefined });
                      }}
                    >
                      Load Insecurely
                    </button>
                  </div>
                </div>
              )}
              
              <div className="flex-1 relative">
                <webview
                  ref={setWebviewRef(tab.id)}
                  src={tab.url}
                  style={{
                    width: '100%',
                    height: '100%',
                    border: 'none',
                    outline: 'none',
                  }}
                  partition={tab.identity?.partition || 'persist:browser'}
                  allowpopups="true"
                />
              </div>
            </div>
          );
        })}

        {/* ── Empty state: shown when no tabs exist (shouldn't happen, but safe) */}
        {tabs.length === 0 && (
          <div className="flex items-center justify-center h-full">
            <p className="text-text-muted text-sm">No tabs open</p>
          </div>
        )}
      </div>
    );
  },
);

export default BrowserView;
