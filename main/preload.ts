import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron';

// ─── Type Definitions for the exposed API ────────────────────────────────────
export type Channels =
  | 'app:get-version'
  | 'app:minimize'
  | 'app:maximize'
  | 'app:close'
  | 'routing:set-mode'
  | 'routing:get-status'
  | 'routing:tor-is-installed'
  | 'routing:tor-get-status'
  | 'routing:tor-stop'
  | 'routing:tor-progress'
  | 'routing:tor-connected'
  | 'routing:tor-error'
  | 'routing:set-doh-provider'
  | 'routing:get-doh-provider'
  | 'vault:unlock'
  | 'vault:lock'
  | 'vault:get-entries'
  | 'vault:add-entry'
  | 'vault:delete-entry'
  | 'vault:clear'
  | 'settings:get-all'
  | 'settings:set-value'
  | 'settings:set-masking'
  | 'threat:check-ip'
  | 'threat:scan'
  | 'mistake:tor-blocked'
  | 'app:emergency-clear'
  | 'app:log-error'
  | 'action:new-tab'
  | 'action:close-tab'
  | 'action:rotate-identity'
  | 'action:toggle-dashboard'
  | 'action:toggle-vault'
  | 'action:open-settings'
  | 'action:focus-address-bar'
  | 'email:create-account'
  | 'email:get-account'
  | 'email:fetch-messages'
  | 'email:read-message'
  | 'email:rotate-account'
  | 'email:delete-account'
  | 'email:get-state'
  | 'email:new-messages'
  | 'email:token-expired';

const electronAPI = {
  /**
   * Send a one-way message to the main process.
   */
  send: (channel: Channels, ...args: unknown[]) => {
    ipcRenderer.send(channel, ...args);
  },

  /**
   * Send a message and await a reply from the main process.
   */
  invoke: (channel: Channels, ...args: unknown[]): Promise<unknown> => {
    return ipcRenderer.invoke(channel, ...args);
  },

  /**
   * Listen for messages FROM the main process.
   */
  on: (
    channel: Channels,
    listener: (event: IpcRendererEvent, ...args: unknown[]) => void,
  ) => {
    ipcRenderer.on(channel, listener);
    // Return a cleanup function
    return () => ipcRenderer.removeListener(channel, listener);
  },

  /**
   * App version helper.
   */
  getVersion: (): Promise<string> => {
    return ipcRenderer.invoke('app:get-version') as Promise<string>;
  },

  /**
   * Window controls.
   */
  window: {
    minimize: () => ipcRenderer.send('app:minimize'),
    maximize: () => ipcRenderer.send('app:maximize'),
    close: () => ipcRenderer.send('app:close'),
  },

  /**
   * Routing controls — exposed as a dedicated sub-API.
   */
  routing: {
    /** Set the routing mode. Returns { success, status?, error? } */
    setMode: (mode: string, vpnConfig?: unknown): Promise<unknown> =>
      ipcRenderer.invoke('routing:set-mode', mode, vpnConfig),

    /** Get current routing status. */
    getStatus: (): Promise<unknown> =>
      ipcRenderer.invoke('routing:get-status'),

    /** Check if Tor binary is installed. */
    isTorInstalled: (): Promise<boolean> =>
      ipcRenderer.invoke('routing:tor-is-installed') as Promise<boolean>,

    /** Get current Tor status. */
    getTorStatus: (): Promise<unknown> =>
      ipcRenderer.invoke('routing:tor-get-status'),

    /** Stop Tor and fall back to DIRECT. */
    stopTor: (): Promise<unknown> =>
      ipcRenderer.invoke('routing:tor-stop'),

    /** Listen for Tor bootstrap progress events. */
    onTorProgress: (callback: (progress: { percent: number; message: string }) => void) => {
      const handler = (_event: IpcRendererEvent, progress: { percent: number; message: string }) => {
        callback(progress);
      };
      ipcRenderer.on('routing:tor-progress', handler);
      return () => ipcRenderer.removeListener('routing:tor-progress', handler);
    },

    /** Listen for Tor connected event. */
    onTorConnected: (callback: () => void) => {
      const handler = () => callback();
      ipcRenderer.on('routing:tor-connected', handler);
      return () => ipcRenderer.removeListener('routing:tor-connected', handler);
    },

    /** Listen for Tor error event. */
    onTorError: (callback: (error: string) => void) => {
      const handler = (_event: IpcRendererEvent, error: string) => {
        callback(error);
      };
      ipcRenderer.on('routing:tor-error', handler);
      return () => ipcRenderer.removeListener('routing:tor-error', handler);
    },
    
    /** Sets the DoH provider. Pass a string like 'CLOUDFLARE' or a custom object. */
    setDohProvider: (providerConfig: unknown): Promise<unknown> =>
      ipcRenderer.invoke('routing:set-doh-provider', providerConfig),
      
    /** Gets the current DoH provider. */
    getDohProvider: (): Promise<unknown> =>
      ipcRenderer.invoke('routing:get-doh-provider'),

    /** Gets the persistent baseline settings for the app. */
    getInitialSettings: (): Promise<{ routingMode: string; vpnConfig: any; dohProvider: string }> =>
      ipcRenderer.invoke('routing:get-settings'),

    /** Clears the session for a given partition. */
    clearSession: (partition: string): Promise<unknown> =>
      ipcRenderer.invoke('routing:clear-session', partition),

    /** Sets the session profile for a given partition. */
    setSessionProfile: (partition: string, profileString: string): Promise<unknown> =>
      ipcRenderer.invoke('routing:set-session-profile', partition, profileString),
  },

  /**
   * Vault controls.
   */
  vault: {
    unlock: (password: string): Promise<any> => ipcRenderer.invoke('vault:unlock', password),
    lock: (): Promise<void> => ipcRenderer.invoke('vault:lock'),
    getEntries: (): Promise<any[]> => ipcRenderer.invoke('vault:get-entries'),
    addEntry: (entry: any): Promise<void> => ipcRenderer.invoke('vault:add-entry', entry),
    deleteEntry: (id: string): Promise<void> => ipcRenderer.invoke('vault:delete-entry', id),
    clearVault: (): Promise<void> => ipcRenderer.invoke('vault:clear'),
  },

  /**
   * Settings controls.
   */
  settings: {
    getAll: (): Promise<any> => ipcRenderer.invoke('settings:get-all'),
    setValue: (key: string, value: any): Promise<void> => ipcRenderer.invoke('settings:set-value', key, value),
    setMasking: (settings: any): Promise<void> => ipcRenderer.invoke('settings:set-masking', settings),
  },

  /**
   * Threat detection.
   */
  threat: {
    checkIpStatus: (): Promise<any> => ipcRenderer.invoke('threat:check-ip'),
    scan: (content: string): Promise<boolean> => ipcRenderer.invoke('threat:scan', content),
    onTorBlocked: (callback: () => void) => {
      const handler = () => callback();
      ipcRenderer.on('mistake:tor-blocked', handler);
      return () => ipcRenderer.removeListener('mistake:tor-blocked', handler);
    }
  },

  /**
   * Disposable email controls.
   */
  email: {
    /** Create a new disposable email account. */
    createAccount: (): Promise<any> => ipcRenderer.invoke('email:create-account'),

    /** Get current account info. */
    getAccount: (): Promise<any> => ipcRenderer.invoke('email:get-account'),

    /** Fetch messages for the current account. */
    fetchMessages: (): Promise<any> => ipcRenderer.invoke('email:fetch-messages'),

    /** Read a single message's full body. */
    readMessage: (messageId: string): Promise<any> => ipcRenderer.invoke('email:read-message', messageId),

    /** Rotate: delete old account, create a new one. */
    rotateAccount: (): Promise<any> => ipcRenderer.invoke('email:rotate-account'),

    /** Delete the current account. */
    deleteAccount: (): Promise<any> => ipcRenderer.invoke('email:delete-account'),

    /** Get the full email state (account + messages). */
    getState: (): Promise<any> => ipcRenderer.invoke('email:get-state'),

    /** Listen for new message notifications from polling. */
    onNewMessages: (callback: (messages: any[]) => void) => {
      const handler = (_event: IpcRendererEvent, messages: any[]) => callback(messages);
      ipcRenderer.on('email:new-messages', handler);
      return () => ipcRenderer.removeListener('email:new-messages', handler);
    },

    /** Listen for token expiration (account gone). */
    onTokenExpired: (callback: () => void) => {
      const handler = () => callback();
      ipcRenderer.on('email:token-expired', handler);
      return () => ipcRenderer.removeListener('email:token-expired', handler);
    },
  }
};

// ─── Expose the safe API to the renderer ─────────────────────────────────────
contextBridge.exposeInMainWorld('electronAPI', electronAPI);

// ─── Type augmentation (used by the renderer's TypeScript) ───────────────────
declare global {
  interface Window {
    electronAPI: typeof electronAPI;
  }
}
