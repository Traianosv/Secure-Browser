/**
 * main/ipc/routing.ts
 *
 * IPC handlers for the routing subsystem.
 * Bridges the renderer's UI with the core Router + TorController.
 */

import { ipcMain, BrowserWindow, session } from 'electron';
import { Router, RouteMode, VpnConfig } from '../../core/routing/router';
import { DohManager, KNOWN_PROVIDERS, DohProvider } from '../../core/routing/doh-manager';
import { setProfileForPartition, clearProfileForPartition } from '../index';
import { getConfig, setConfig } from '../../core/store/settings';

// ─── Module-level instances ───────────────────────────────────────────────────
let router: Router | null = null;
let dohManager: DohManager | null = null;

/**
 * Initialize the routing IPC handlers.
 * Must be called after app.whenReady() since we use session APIs.
 */
export function registerRoutingHandlers(routerInstance: Router, dohManagerInstance: DohManager): void {
  router = routerInstance;
  dohManager = dohManagerInstance;

  // ── Set routing mode ────────────────────────────────────────────────────
  ipcMain.handle('routing:set-mode', async (_event, mode: RouteMode, vpnConfig?: VpnConfig) => {
    if (!router) throw new Error('Router not initialized');

    // For TOR mode, forward progress events to the renderer
    const win = BrowserWindow.getAllWindows()[0];

    // Save to store
    setConfig('routingMode', mode);
    if (mode === 'VPN' && vpnConfig) {
      setConfig('vpnConfig', vpnConfig);
    }

    if (mode === 'TOR') {
      // Remove any existing listeners to avoid duplicates
      router.torController.removeAllListeners('progress');
      router.torController.removeAllListeners('connected');
      router.torController.removeAllListeners('error');

      router.torController.on('progress', (p: { percent: number; message: string }) => {
        win?.webContents.send('routing:tor-progress', p);
      });

      router.torController.once('connected', () => {
        win?.webContents.send('routing:tor-connected');
      });

      router.torController.once('error', (err: string) => {
        win?.webContents.send('routing:tor-error', err);
      });

      try {
        await router.setTor();
        return { success: true, status: router.getStatus() };
      } catch (err: any) {
        return { success: false, error: err.message, status: router.getStatus() };
      }
    } else if (mode === 'VPN') {
      if (!vpnConfig) {
        return { success: false, error: 'VPN mode requires proxy configuration' };
      }
      await router.setVpn(vpnConfig);
      return { success: true, status: router.getStatus() };
    } else {
      await router.setDirect();
      return { success: true, status: router.getStatus() };
    }
  });

  // ── Get routing status ──────────────────────────────────────────────────
  ipcMain.handle('routing:get-status', async () => {
    if (!router) return null;
    return router.getStatus();
  });

  // ── Check if Tor is installed ───────────────────────────────────────────
  ipcMain.handle('routing:tor-is-installed', async () => {
    if (!router) return false;
    return router.torController.isTorInstalled();
  });

  // ── Get Tor status ──────────────────────────────────────────────────────
  ipcMain.handle('routing:tor-get-status', async () => {
    if (!router) return null;
    return router.torController.getStatus();
  });

  // ── Stop Tor ────────────────────────────────────────────────────────────
  ipcMain.handle('routing:tor-stop', async () => {
    if (!router) return;
    router.torController.stop();
    await router.setDirect();
    setConfig('routingMode', 'DIRECT');
    return router.getStatus();
  });

  // ── DoH Settings ────────────────────────────────────────────────────────
  
  ipcMain.handle('routing:set-doh-provider', async (_event, providerConfig: string | DohProvider) => {
    if (!dohManager) return { success: false };
    
    if (typeof providerConfig === 'string') {
      // Find known provider by key (e.g. 'CLOUDFLARE')
      // Save to store
      setConfig('dohProvider', providerConfig.toUpperCase());

      const known = KNOWN_PROVIDERS[providerConfig.toUpperCase()];
      if (known) {
        dohManager.setProvider(known);
        return { success: true, provider: known };
      }
      return { success: false, error: 'Unknown named provider' };
    } else {
      // Custom provider
      setConfig('dohProvider', providerConfig.name || 'CUSTOM');
      dohManager.setProvider(providerConfig);
      return { success: true, provider: providerConfig };
    }
  });

  ipcMain.handle('routing:get-doh-provider', async () => {
    if (!dohManager) return null;
    return dohManager.provider;
  });

  // ── Settings ───────────────────────────────────────────────────────────
  ipcMain.handle('routing:get-settings', async () => {
    return {
      routingMode: getConfig('routingMode', 'DIRECT'),
      vpnConfig: getConfig('vpnConfig', null),
      dohProvider: getConfig('dohProvider', 'Cloudflare')
    };
  });

  // Session Management
  ipcMain.handle('routing:clear-session', async (_event, partition: string) => {
    // Unregister from router and doh
    if (router) router.unregisterPartition(partition);
    if (dohManager) dohManager.unregisterPartition(partition);
    
    clearProfileForPartition(partition);

    const ses = session.fromPartition(partition);
    await ses.clearStorageData();
    return true;
  });

  ipcMain.handle('routing:set-session-profile', async (_event, partition: string, profileString: string) => {
    // Store the profile string for this partition in memory so main/index.ts can inject it on webview creation
    setProfileForPartition(partition, profileString);
    
    // Register with router and dohManager so rules apply immediately
    if (router) await router.registerPartition(partition);
    if (dohManager) dohManager.registerPartition(partition);
    
    return true;
  });
}

/**
 * Get the module-level router instance (for use in main process code).
 */
export function getRouter(): Router | null {
  return router;
}

export function getDohManager(): DohManager | null {
  return dohManager;
}
