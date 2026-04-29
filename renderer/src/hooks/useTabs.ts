import { useState, useCallback, useMemo } from 'react';
import { Tab, TAB_COLORS, NEW_TAB_URL, RouteType } from '../types';
import { generateIdentity } from '@core/identity/identity-engine';

let tabCounter = 0;
let colorIndex = 0;

function nextColor(): string {
  const color = TAB_COLORS[colorIndex % TAB_COLORS.length];
  colorIndex++;
  return color;
}

function generateId(): string {
  tabCounter++;
  return `tab-${Date.now()}-${tabCounter}`;
}

function createTabIdentity(tabId: string) {
  const identity = generateIdentity(tabId);
  const profileString = JSON.stringify(identity.fingerprint);
  // Send IPC to register the partition with the profile so the main process knows about it
  // This uses a fire-and-forget promise.
  window.electronAPI?.routing.setSessionProfile(identity.partition, profileString).catch(console.error);
  return identity;
}

function createTab(overrides?: Partial<Tab>): Tab {
  const tabId = generateId();
  return {
    id: tabId,
    title: 'New Identity Tab',
    url: NEW_TAB_URL,
    color: nextColor(),
    isLoading: false,
    isSecure: false,
    anonymityScore: 85,
    routeType: 'TOR' as RouteType,
    warnings: [],
    identity: createTabIdentity(tabId),
    ...overrides,
  };
}

export interface UseTabsReturn {
  tabs: Tab[];
  activeTabId: string;
  activeTab: Tab | undefined;
  addTab: (overrides?: Partial<Tab>) => Tab;
  closeTab: (id: string) => void;
  setActiveTab: (id: string) => void;
  updateTab: (id: string, updates: Partial<Tab>) => void;
  rotateIdentity: (id: string) => void;
}

export function useTabs(): UseTabsReturn {
  const [tabs, setTabs] = useState<Tab[]>(() => [createTab()]);
  const [activeTabId, setActiveTabId] = useState<string>(() => tabs[0].id);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId),
    [tabs, activeTabId],
  );

  const addTab = useCallback((overrides?: Partial<Tab>): Tab => {
    const tab = createTab(overrides);
    setTabs((prev) => [...prev, tab]);
    setActiveTabId(tab.id);
    return tab;
  }, []);

  const closeTab = useCallback(
    (id: string) => {
      setTabs((prev) => {
        if (prev.length <= 1) return prev; // never close the last tab
        const tabToClose = prev.find((t) => t.id === id);
        if (tabToClose && tabToClose.warnings && tabToClose.warnings.length > 0) {
          const confirmed = window.confirm("You have an active session with potential identity exposure. Close anyway?");
          if (!confirmed) {
            return prev;
          }
        }
        const index = prev.findIndex((t) => t.id === id);
        const next = prev.filter((t) => t.id !== id);

        // If closing the active tab, switch to an adjacent one
        if (id === activeTabId) {
          const newIndex = Math.min(index, next.length - 1);
          setActiveTabId(next[newIndex].id);
        }

        return next;
      });
    },
    [activeTabId],
  );

  const setActive = useCallback((id: string) => {
    setActiveTabId(id);
  }, []);

  const updateTab = useCallback((id: string, updates: Partial<Tab>) => {
    setTabs((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...updates } : t)),
    );
  }, []);

  const rotateIdentity = useCallback((id: string) => {
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id === id) {
          // Clear electron session storage by sending an IPC message (we will implement this next)
          if (t.identity?.partition) {
            window.electronAPI?.routing.clearSession(t.identity.partition).catch(console.error);
          }
          return {
            ...t,
            identity: createTabIdentity(t.id),
            // Optionally, we could reset the URL to NEW_TAB_URL, but keeping the URL lets them reload with a new identity.
            // Let's reset the URL so it's a true fresh state.
            url: NEW_TAB_URL,
            title: 'New Identity Tab'
          };
        }
        return t;
      })
    );
  }, []);

  return {
    tabs,
    activeTabId,
    activeTab,
    addTab,
    closeTab,
    setActiveTab: setActive,
    updateTab,
    rotateIdentity
  };
}
