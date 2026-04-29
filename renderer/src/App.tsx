import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import NavigationBar from './components/NavigationBar';
import TabBar from './components/TabBar';
import BrowserView from './components/BrowserView';
import PrivacyDashboard from './components/PrivacyDashboard';
import TorConnectionModal from './components/TorConnectionModal';
import { useTabs } from './hooks/useTabs';
import { useAnonymityScore } from './hooks/useAnonymityScore';
import { usePrivacyStore } from './stores/privacyStore';
import ToastContainer from './components/ToastContainer';
import { IdentityVaultModal } from './components/IdentityVaultModal';
import Settings from '@/pages/Settings';
import About from '@/pages/About';
import { Onboarding } from '@/components/Onboarding';
import { ErrorBoundary } from './components/ErrorBoundary';
import { useVaultStore } from './stores/vaultStore';
import DisposableMailPanel from './components/DisposableMailPanel';
import type { BrowserViewHandle, PrivacyDashboardData } from './types';

// ─── URL normalization ────────────────────────────────────────────────────────
function normalizeUrl(input: string): string {
  let url = input.trim();
  if (!url) return '';

  if (url.startsWith('data:')) return url;

  if (!/^https?:\/\//i.test(url)) {
    if (/^[^\s]+\.[^\s]+/.test(url)) {
      url = `https://${url}`;
    } else {
      url = `https://www.google.com/search?q=${encodeURIComponent(url)}`;
    }
  }

  return url;
}

// ─── Root App Component ───────────────────────────────────────────────────────
export default function App(): React.ReactElement {
  const {
    tabs,
    activeTabId,
    activeTab,
    addTab,
    closeTab,
    setActiveTab,
    updateTab,
    rotateIdentity,
  } = useTabs();

  const {
    setMaskingSetting,
    resetToDefaults,
    dohProvider,
    setDohProvider
  } = usePrivacyStore();

  const browserRef = useRef<BrowserViewHandle>(null);
  const [addressInput, setAddressInput] = useState('');
  const [isDashboardOpen, setIsDashboardOpen] = useState(false);
  const [isTorModalOpen, setIsTorModalOpen] = useState(false);
  const [isVaultOpen, setIsVaultOpen] = useState(false);
  const [activeView, setActiveView] = useState<'BROWSER' | 'SETTINGS' | 'ABOUT'>('BROWSER');
  const [showOnboarding, setShowOnboarding] = useState(!localStorage.getItem('aegis_onboarded'));
  const [isMailOpen, setIsMailOpen] = useState(false);
  const [unreadMailCount, setUnreadMailCount] = useState(0);

  // ── Live anonymity score from Zustand store ─────────────────────────────
  const { score, breakdown, level, color, factors } = useAnonymityScore();
  const privacyStore = usePrivacyStore();

  // ── Initialize persistent settings & show Tor modal ─────────────────────
  useEffect(() => {
    privacyStore.initFromBackend().then(() => {
      // The store is now synced. Wait a tick to let Zustand update the factors.
      setTimeout(() => {
        const currentRouting = usePrivacyStore.getState().routing;
        if (currentRouting === 'TOR') {
          setIsTorModalOpen(true);
        }
      }, 0);
    });
  }, []); // Only on mount

  // ── Build privacy dashboard data from live store ────────────────────────
  const privacyData: PrivacyDashboardData = {
    anonymityScore: score,
    route: {
      protocol: factors.routing as 'TOR' | 'VPN' | 'DIRECT',
      exitCountry: factors.routing === 'TOR' ? 'Switzerland'
        : factors.routing === 'VPN' ? 'Netherlands'
        : 'Local',
      exitCountryFlag: factors.routing === 'TOR' ? '🇨🇭'
        : factors.routing === 'VPN' ? '🇳🇱'
        : '📍',
      latencyMs: factors.routing === 'TOR' ? 340
        : factors.routing === 'VPN' ? 45
        : 8,
      dohProvider: privacyStore.dohProvider,
    },
    identity: activeTab?.identity || {
      id: 'mock',
      name: 'Ghost',
      email: 'ghost@aegismail.temp',
      ageMinutes: 0,
      createdAt: Date.now(),
      partition: 'mock',
      fingerprint: {
        id: 'mock', name: 'Mock', userAgent: '', platform: '', languages: [],
        hardwareConcurrency: 4, deviceMemory: 8, screen: { width: 1920, height: 1080, colorDepth: 24 },
        webgl: { vendor: '', renderer: '' }, timezone: 'UTC', oscpu: ''
      }
    },
    warnings: activeTab?.warnings && activeTab.warnings.length > 0 ? activeTab.warnings : [],
    fingerprint: [
      { name: 'Canvas', key: 'canvas', spoofed: factors.fingerprintSpoofing },
      { name: 'WebGL', key: 'webgl', spoofed: factors.fingerprintSpoofing },
      { name: 'Fonts', key: 'fonts', spoofed: factors.fingerprintSpoofing },
      { name: 'Navigator', key: 'navigator', spoofed: factors.fingerprintSpoofing },
    ],
    scoreBreakdown: breakdown,
    scoreLevel: level,
    scoreColor: color,
  };

  // ── Prevent app closure if there are warnings ────────────────────────────
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      const hasWarnings = tabs.some(tab => tab.warnings && tab.warnings.length > 0);
      if (hasWarnings) {
        e.preventDefault();
        e.returnValue = 'You have an active session with potential identity exposure. Close anyway?';
        return e.returnValue;
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [tabs]);

  // ── Sync the live score back to the active tab ──────────────────────────
  useEffect(() => {
    if (activeTab && activeTab.anonymityScore !== score) {
      updateTab(activeTabId, {
        anonymityScore: score,
        routeType: factors.routing as 'TOR' | 'VPN' | 'DIRECT',
      });
    }
  }, [score, factors.routing, activeTabId]);

  // ── Sync address bar with active tab URL ────────────────────────────────
  useEffect(() => {
    if (activeTab) {
      setAddressInput(activeTab.url);
    }
  }, [activeTabId, activeTab?.url]);

  // ── Periodic IP Check ─────────────────────────────────────────────────────
  useEffect(() => {
    const handleWarning = (e: any) => {
      const { type } = e.detail;
      if (type === 'blocked') {
        console.log('[Anti-Detection] Block detected. Switching route...');
        rotateIdentity(activeTabId);
      }
    };
    window.addEventListener('toast:warning', handleWarning);
    return () => window.removeEventListener('toast:warning', handleWarning);
  }, [activeTabId, rotateIdentity]);

  useEffect(() => {
    const checkIp = async () => {
      try {
        const status = await window.electronAPI?.threat.checkIpStatus();
        console.log('[Threat Detector] IP Status:', status);
        // We can store this in privacyStore for the dashboard to see
        // For now, let's just log a warning if it's NOT Tor when it should be
      } catch (err) {}
    };

    checkIp();
    const interval = setInterval(checkIp, 10 * 60 * 1000); // Check every 10 mins
    return () => clearInterval(interval);
  }, [privacyStore.routing]);


  // ── Sync Masking Settings to Webviews ─────────────────────────────────────
  useEffect(() => {
    const unsub = usePrivacyStore.subscribe(
      (state) => state.maskingSettings,
      (settings) => {
        // Send to all active webviews
        const webviews = document.querySelectorAll('webview');
        webviews.forEach((wv: any) => {
          try {
            wv.send('masking:update', settings);
          } catch (e) {}
        });
      },
      { fireImmediately: true }
    );
    return unsub;
  }, []);

  // ── Listen for email notifications (for unread badge) ───────────────────
  useEffect(() => {
    if (!window.electronAPI?.email) return;

    const cleanup = window.electronAPI.email.onNewMessages((newMsgs: any[]) => {
      setUnreadMailCount(prev => prev + newMsgs.length);
    });

    return () => { cleanup?.(); };
  }, []);

  // ── Keyboard shortcut system ───────────────────────────────────────────
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isCmd = e.ctrlKey || e.metaKey;
      
      if (isCmd && e.shiftKey && e.key === 'P') {
        e.preventDefault();
        setIsDashboardOpen((prev) => !prev);
      }
      if (isCmd && e.shiftKey && e.key === 'V') {
        e.preventDefault();
        setIsVaultOpen(true);
      }
      if (isCmd && e.key === 't') {
        e.preventDefault();
        addTab();
        setActiveView('BROWSER');
      }
      if (isCmd && e.key === 'w') {
        e.preventDefault();
        closeTab(activeTabId);
      }
      if (isCmd && e.key === 'l') {
        e.preventDefault();
        const navBar = document.querySelector('input[type="text"]');
        if (navBar instanceof HTMLInputElement) navBar.focus();
      }
      if (isCmd && e.shiftKey && e.key === 'R') {
        e.preventDefault();
        rotateIdentity(activeTabId);
      }
      if (isCmd && e.key === ',') {
        e.preventDefault();
        setActiveView(prev => prev === 'SETTINGS' ? 'BROWSER' : 'SETTINGS');
      }
      if (isCmd && e.shiftKey && e.key === 'A') {
        e.preventDefault();
        setActiveView(prev => prev === 'ABOUT' ? 'BROWSER' : 'ABOUT');
      }
      if (isCmd && e.shiftKey && e.key === 'M') {
        e.preventDefault();
        setIsMailOpen(prev => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    
    // ── IPC Listeners for Menu Actions ───────────────────────────────
    const handleNewTabAction = () => { addTab(); setActiveView('BROWSER'); };
    const handleCloseTabAction = () => closeTab(activeTabId);
    const handleRotateAction = () => rotateIdentity(activeTabId);
    const handleDashboardAction = () => setIsDashboardOpen(prev => !prev);
    const handleVaultAction = () => setIsVaultOpen(true);
    const handleSettingsAction = () => setActiveView('SETTINGS');
    const handleFocusBarAction = () => {
      const navBar = document.querySelector('input[type="text"]');
      if (navBar instanceof HTMLInputElement) navBar.focus();
    };

    window.electronAPI?.on('action:new-tab', handleNewTabAction);
    window.electronAPI?.on('action:close-tab', handleCloseTabAction);
    window.electronAPI?.on('action:rotate-identity', handleRotateAction);
    window.electronAPI?.on('action:toggle-dashboard', handleDashboardAction);
    window.electronAPI?.on('action:toggle-vault', handleVaultAction);
    window.electronAPI?.on('action:open-settings', handleSettingsAction);
    window.electronAPI?.on('action:focus-address-bar', handleFocusBarAction);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      // Clean up IPC listeners could be added here if window.electronAPI.removeListener exists
    };
  }, [activeTabId, addTab, closeTab, rotateIdentity]);

  const handleDismissWarning = useCallback((warningId: string) => {
    const tab = tabs.find(t => t.id === activeTabId);
    if (tab && tab.warnings) {
      updateTab(activeTabId, {
        warnings: tab.warnings.filter(w => w.id !== warningId)
      });
    }
  }, [activeTabId, tabs, updateTab]);

  // ── Toggle handler ──────────────────────────────────────────────────────
  const toggleDashboard = useCallback(() => {
    setIsDashboardOpen((prev) => !prev);
  }, []);

  // ── Tor modal handlers ──────────────────────────────────────────────────
  const handleTorModalClose = useCallback(() => {
    setIsTorModalOpen(false);
  }, []);

  const handleTorModalCancel = useCallback(() => {
    setIsTorModalOpen(false);
    // Switch to DIRECT mode when user cancels Tor connection
    privacyStore.setRouting('DIRECT');
  }, [privacyStore]);

  // ── Navigation handlers ─────────────────────────────────────────────────
  const handleNavigate = useCallback(
    (rawUrl: string) => {
      const url = normalizeUrl(rawUrl);
      if (!url) return;

      updateTab(activeTabId, { url, isLoading: true });
      setAddressInput(url);
      browserRef.current?.loadURL(url);
    },
    [activeTabId, updateTab],
  );

  const handleBack = useCallback(() => browserRef.current?.goBack(), []);
  const handleForward = useCallback(() => browserRef.current?.goForward(), []);
  const handleRefresh = useCallback(() => browserRef.current?.reload(), []);

  // ── Sync Routing to Backend (Moved after handleRefresh) ─────────────────
  useEffect(() => {
    const unsub = usePrivacyStore.subscribe(
      (state) => ({ routing: state.routing, vpnConfig: state.vpnConfig }),
      ({ routing, vpnConfig }) => {
        window.electronAPI?.routing.setMode(routing, vpnConfig || undefined)
          .then((res: any) => {
            if (!res.success) {
              window.dispatchEvent(new CustomEvent('toast:error', { detail: { message: res.error } }));
            } else {
              handleRefresh();
            }
          });
      }
    );
    return unsub;
  }, [handleRefresh]);

  const handleNewTab = useCallback(() => {
    addTab();
  }, [addTab]);

  const handleExportReport = useCallback(() => {
    const { scoreResult, warningHistory, blockedTrackerCount, routing } = usePrivacyStore.getState();
    const reportData = {
      timestamp: new Date().toISOString(),
      score: scoreResult.score,
      threatsBlocked: blockedTrackerCount,
      warnings: warningHistory,
      route: routing
    };
    
    const html = `
      <html>
        <head>
          <title>Aegis Privacy Audit - ${reportData.timestamp}</title>
          <style>
            body { font-family: sans-serif; background: #0D0F14; color: #fff; padding: 40px; }
            .card { background: #1A1D23; padding: 20px; border-radius: 20px; margin-bottom: 20px; border: 1px solid #333; }
            .score { font-size: 48px; font-weight: bold; color: #4FD1C5; }
          </style>
        </head>
        <body>
          <h1>AEGIS PRIVACY AUDIT</h1>
          <div class="card">
            <h2>Session Summary</h2>
            <div class="score">${reportData.score} pts</div>
            <p>Threats Neutralized: ${reportData.threatsBlocked}</p>
            <p>Global Routing: ${reportData.route}</p>
          </div>
          <div class="card">
            <h2>Recent Warnings</h2>
            ${reportData.warnings.map(w => `<p>⚠️ [${new Date(w.timestamp).toLocaleTimeString()}] ${w.message}</p>`).join('')}
          </div>
        </body>
      </html>
    `;
    
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aegis-privacy-audit-${Date.now()}.html`;
    a.click();
    window.dispatchEvent(new CustomEvent('toast:success', { detail: { message: 'Privacy report exported locally' } }));
  }, [addTab]);

  return (
    <ErrorBoundary>
      <div className="flex flex-col h-screen bg-[#0D0F14] overflow-hidden relative">
        {/* Onboarding Overlay */}
        {showOnboarding && (
          <Onboarding onComplete={() => {
            localStorage.setItem('aegis_onboarded', 'true');
            setShowOnboarding(false);
          }} />
        )}

        {/* Global Progress Bar */}
        {activeTab?.isLoading && (
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: '100%' }}
            transition={{ duration: 2, ease: "easeInOut" }}
            className="absolute top-0 left-0 h-[2px] bg-gradient-to-r from-teal-400 to-cyan-500 z-[110]"
          />
        )}

        {/* ── Modals ─────────────────────────────────────────────────────── */}
        <TorConnectionModal
          isOpen={isTorModalOpen}
          onClose={handleTorModalClose}
          onCancel={handleTorModalCancel}
        />
        <IdentityVaultModal
          isOpen={isVaultOpen}
          onClose={() => setIsVaultOpen(false)}
          onSaveCurrentIdentity={async () => {
             if (activeTab?.identity) {
               const { addEntry } = (await import('./stores/vaultStore')).useVaultStore.getState();
               await addEntry({
                 label: activeTab.identity.name,
                 type: 'identity',
                 data: {
                   email: activeTab.identity.email,
                   notes: `Saved from ${activeTab.url}`
                 }
               });
               // Show a success toast
               window.dispatchEvent(new CustomEvent('toast:success', { detail: { message: 'Identity saved to vault' } }));
             }
          }}
        />
        
        {/* ── Toasts ───────────────────────────────────────────────────────── */}
        <ToastContainer />

        {/* ── Navigation Bar ────────────────────────────────────────────────── */}
        <NavigationBar
          activeTab={activeTab}
          addressValue={addressInput}
          onAddressChange={setAddressInput}
          onNavigate={(url) => { handleNavigate(url); setActiveView('BROWSER'); }}
          onBack={handleBack}
          onForward={handleForward}
          onRefresh={handleRefresh}
          onRotateIdentity={() => rotateIdentity(activeTabId)}
          isDashboardOpen={isDashboardOpen}
          onToggleDashboard={toggleDashboard}
          blockedTrackerCount={privacyStore.blockedTrackerCount}
          isMailOpen={isMailOpen}
          onToggleMail={() => setIsMailOpen(prev => !prev)}
          unreadMailCount={unreadMailCount}
        />

        {/* ── Tab Bar ───────────────────────────────────────────────────────── */}
        <TabBar
          tabs={tabs}
          activeTabId={activeTabId}
          onSelectTab={(id) => { setActiveTab(id); setActiveView('BROWSER'); }}
          onCloseTab={closeTab}
          onNewTab={() => { handleNewTab(); setActiveView('BROWSER'); }}
        />

        {/* ── Content area ──────────────────────────────────────────────────── */}
        <div className="flex flex-1 overflow-hidden relative">
          <AnimatePresence mode="wait">
            {activeView === 'BROWSER' ? (
              <motion.div 
                key="browser"
                className="flex-1 flex overflow-hidden"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <BrowserView
                  ref={browserRef}
                  tabs={tabs}
                  activeTabId={activeTabId}
                  onTabUpdate={updateTab}
                />
              </motion.div>
            ) : activeView === 'SETTINGS' ? (
              <motion.div 
                key="settings"
                className="flex-1 overflow-auto"
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -20, opacity: 0 }}
              >
                <Settings />
              </motion.div>
            ) : activeView === 'ABOUT' ? (
                <motion.div 
                  key="about"
                  className="flex-1 overflow-auto"
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -20, opacity: 0 }}
                >
                  <About />
                </motion.div>
              ) : null}
          </AnimatePresence>

          {/* Privacy Dashboard Sidebar */}
          <PrivacyDashboard
          isOpen={isDashboardOpen}
          onClose={toggleDashboard}
          onDismissWarning={handleDismissWarning}
          data={privacyData}
          onExportReport={handleExportReport}
        />

          {/* Disposable Mail Panel */}
          <DisposableMailPanel
            isOpen={isMailOpen}
            onClose={() => setIsMailOpen(false)}
          />
        </div>
      </div>
    </ErrorBoundary>
  );
}
