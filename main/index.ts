import { app, BrowserWindow, ipcMain, session, Tray, Menu, nativeImage, shell } from 'electron';
import path from 'path';
import { registerIpcHandlers } from './ipc';
import { registerRoutingHandlers } from './ipc/routing';
import { registerEmailHandlers, getEmailService } from './ipc/email';
import { registerVaultHandlers } from './ipc/vault';
import { registerSettingsHandlers } from './ipc/settings';
import { Router } from '../core/routing/router';
import { DohManager, KNOWN_PROVIDERS } from '../core/routing/doh-manager';
import { VaultManager } from '../core/vault/vault-manager';
import { ThreatDetector } from '../core/threat-detector/threat-detector';
import { initStore, getConfig } from '../core/store/settings';
import { getRandomProfile } from '../core/fingerprint/fingerprint-engine';

// ─── Environment ──────────────────────────────────────────────────────────────
const isDev = !app.isPackaged;
const RENDERER_PORT = 5173;

// ─── Fingerprint preload path ─────────────────────────────────────────────────
// __dirname at runtime = dist-electron/main/  (compiled output)
// webview-preload.js is at project-root/core/fingerprint/webview-preload.js
const fingerprintPreloadPath = path.resolve(
  __dirname,
  '../../core/fingerprint/webview-preload.js',
);

// ─── Routing ──────────────────────────────────────────────────────────────────
// Router and DoH instances — created after app is ready (uses session APIs)
let router: Router;
let dohManager: DohManager;
let vaultManager: VaultManager;
let threatDetector: ThreatDetector;

// ─── Tracker Blocking ─────────────────────────────────────────────────────────
const TRACKER_DOMAINS = [
  'google-analytics.com',
  'doubleclick.net',
  'facebook.net',
  'amplitude.com',
  'mixpanel.com',
  'segment.io',
  'hotjar.com'
];

let blockedTrackerCount = 0;

function setupTrackerBlocking(ses: Electron.Session) {
  ses.webRequest.onBeforeRequest({ urls: ['https://*/*', 'http://*/*'] }, (details, callback) => {
    const isTracker = TRACKER_DOMAINS.some(domain => details.url.includes(domain));
    if (isTracker) {
      blockedTrackerCount++;
      // Send message to all windows or a specific one? 
      // For now, we'll let the renderer pull or push it via IPC
      callback({ cancel: true });
    } else {
      callback({ cancel: false });
    }
  });
}

// ─── Ephemeral Sessions / Identity ──────────────────────────────────────────
const partitionProfiles = new Map<string, string>();

export function setProfileForPartition(partition: string, profileString: string) {
  partitionProfiles.set(partition, profileString);
}

export function getProfileForPartition(partition: string): string | undefined {
  return partitionProfiles.get(partition);
}

export function clearProfileForPartition(partition: string) {
  partitionProfiles.delete(partition);
}

// ─── Window Creation ──────────────────────────────────────────────────────────
function createWindow(): BrowserWindow {
  const preloadPath = path.join(__dirname, 'preload.js');

  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    backgroundColor: '#0D0F14',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 14, y: 14 },
    show: false, // Show only when ready
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webviewTag: true,
      webSecurity: true,
    },
  });

  // ── Webview security & fingerprint preload ──────────────────────────────────
  win.webContents.on('will-attach-webview', (_event, webPreferences, params) => {
    delete webPreferences.preload;
    (webPreferences as any).nodeIntegration = false;
    (webPreferences as any).nodeIntegrationInSubFrames = false;
    (webPreferences as any).enableRemoteModule = false;
    (webPreferences as any).allowRunningInsecureContent = false;
    (webPreferences as any).contextIsolation = false;
    (webPreferences as any).preload = fingerprintPreloadPath;

    // The partition is sometimes provided in params, sometimes in webPreferences
    const p = (webPreferences as any).partition || (params as any).partition;
    const maskingSettings = getConfig('maskingSettings', {
      mouseJitter: true,
      typingDelay: true,
      scrollJitter: true,
      timingNoise: true,
      webrtcProtection: true,
    });

    const args = [`--masking-settings=${JSON.stringify(maskingSettings)}`];

    if (p) {
      const profileString = getProfileForPartition(p);
      if (profileString) {
        args.push(`--fp-profile=${profileString}`);
      }
    }
    (webPreferences as any).additionalArguments = args;

    // Detect blocks on dom-ready
    (win as any).webContents.on('ipc-message', (event: any, channel: string, ...args: any[]) => {
      if (channel === 'mistake:dom-ready') {
        const webview = event.sender;
        webview.executeJavaScript('document.body.innerText').then((text: string) => {
          if (threatDetector.scanForBlocks(text)) {
            webview.send('mistake:tor-blocked');
          }
        });
      }
    });

    // Also setup tracker blocking for this partition
    if (p) {
      setupTrackerBlocking(session.fromPartition(p));
    }
  });

  if (isDev) {
    win.loadURL(`http://localhost:${RENDERER_PORT}`);
    win.webContents.openDevTools({ mode: 'detach' });
  } else {
    win.loadFile(path.join(__dirname, '../dist/renderer/index.html'));
  }

  win.once('ready-to-show', () => {
    win.show();
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  return win;
}

// ─── App Lifecycle ────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  registerIpcHandlers();
  registerSettingsHandlers();

  // Initialize persistent settings
  initStore();
  const config = {
    routingMode: getConfig('routingMode', 'DIRECT'),
    vpnConfig: getConfig('vpnConfig', null),
    dohProvider: getConfig('dohProvider', 'Cloudflare')
  };

  // ─── Ephemeral Identity Startup ──────────────────────────────────────────
  const startupProfile = getRandomProfile();
  console.log(`[Identity] Ephemeral Identity generated: ${startupProfile.name}`);
  
  // Create the managers
  router = new Router();
  dohManager = new DohManager();
  vaultManager = new VaultManager();
  threatDetector = new ThreatDetector();
  
  // Register the initial 'persist:browser' partition with the startup profile
  setProfileForPartition('persist:browser', JSON.stringify(startupProfile));
  dohManager.registerPartition('persist:browser');
  dohManager.start();

  registerRoutingHandlers(router, dohManager);
  registerVaultHandlers(vaultManager);

  // ─── Disposable Email Service ──────────────────────────────────────────
  const emailService = registerEmailHandlers();
  // Auto-create a disposable inbox on startup
  emailService.createAccount().then((acct) => {
    console.log(`[Email] Startup inbox ready: ${acct.address}`);
  }).catch((err) => {
    console.warn('[Email] Failed to create startup inbox:', err.message);
  });

  // ── macOS Application Menu ────────────────────────────────────────────────
  const template: any[] = [
    ...(process.platform === 'darwin' ? [{
      label: app.name,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { label: 'Preferences...', accelerator: 'CmdOrCtrl+,', click: () => win.webContents.send('action:open-settings') },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' }
      ]
    }] : []),
    {
      label: 'File',
      submenu: [
        { label: 'New Identity Tab', accelerator: 'CmdOrCtrl+T', click: () => win.webContents.send('action:new-tab') },
        { label: 'Close Tab', accelerator: 'CmdOrCtrl+W', click: () => win.webContents.send('action:close-tab') },
        { type: 'separator' },
        { label: 'Rotate Session', accelerator: 'CmdOrCtrl+Shift+R', click: () => win.webContents.send('action:rotate-identity') },
        { type: 'separator' },
        { role: 'close' }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { type: 'separator' },
        { label: 'Focus Address Bar', accelerator: 'CmdOrCtrl+L', click: () => win.webContents.send('action:focus-address-bar') },
        { type: 'separator' },
        { label: 'Toggle Privacy Dashboard', accelerator: 'CmdOrCtrl+Shift+P', click: () => win.webContents.send('action:toggle-dashboard') },
        { label: 'Open Identity Vault', accelerator: 'CmdOrCtrl+Shift+V', click: () => win.webContents.send('action:toggle-vault') },
      ]
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        ...(process.platform === 'darwin' ? [
          { type: 'separator' },
          { role: 'front' },
          { type: 'separator' },
          { role: 'window' }
        ] : [
          { role: 'close' }
        ])
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);

  // ── Tray Icon ─────────────────────────────────────────────────────────────
  let tray: Tray | null = null;
  const icon = nativeImage.createEmpty(); // Placeholder, in production use an asset
  tray = new Tray(icon);
  const contextMenu = Menu.buildFromTemplate([
    { label: 'Show Aegis', click: () => {
      const win = BrowserWindow.getAllWindows()[0];
      if (win) {
        win.show();
        win.focus();
      }
    }},
    { type: 'separator' },
    { label: 'Rotate All Identities', click: () => {
        BrowserWindow.getAllWindows()[0]?.webContents.send('action:rotate-all');
    }},
    { label: 'Emergency Clear', click: async () => {
        const win = BrowserWindow.getAllWindows()[0];
        if (win) win.webContents.send('action:emergency-clear');
        
        // Wipe all sessions in main
        const sessions = session.fromPartition(''); // Default
        await sessions.clearStorageData();
        app.relaunch();
        app.exit();
    }},
    { type: 'separator' },
    { label: 'Quit Secure Browser', click: () => app.quit() }
  ]);
  tray.setToolTip('Secure Browser Beta');
  tray.setContextMenu(contextMenu);

  ipcMain.handle('threat:check-ip', async () => {
    return await threatDetector.checkExitIpStatus();
  });

  ipcMain.handle('threat:scan', async (_event, content: string) => {
    return threatDetector.scanForBlocks(content);
  });

  ipcMain.on('app:emergency-clear', async () => {
    console.log('[App] EMERGENCY CLEAR TRIGGERED');
    const sessions = session.fromPartition('persist:main');
    await sessions.clearStorageData();
    app.relaunch();
    app.exit();
  });

  ipcMain.on('app:log-error', (event, error: string) => {
    const fs = require('fs');
    const path = require('path');
    const logPath = path.join(app.getPath('userData'), 'crash.log');
    const entry = `[${new Date().toISOString()}] ${error}\n`;
    fs.appendFileSync(logPath, entry);
    console.log('[Crash Reporter] Logged error to:', logPath);
  });

  // Apply initial routing configurations based on persistent store
  const providerKey = (config.dohProvider || 'CLOUDFLARE').toUpperCase();
  const knownProvider = (KNOWN_PROVIDERS as any)[providerKey] || (KNOWN_PROVIDERS as any).CLOUDFLARE;
  dohManager.setProvider(knownProvider);
  
  if (config.routingMode === 'TOR') {
    router.setTor().catch(err => {
      console.warn('[Main] Tor initial connection failed:', err.message);
      router.setDirect();
    });
  } else if (config.routingMode === 'VPN' && config.vpnConfig) {
    router.setVpn(config.vpnConfig).catch(err => {
      console.warn('[Main] VPN initial connection failed:', err.message);
      router.setDirect();
    });
  } else {
    router.setDirect().catch(console.error);
  }

  const win = createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });

  // ── Auto-updater ───────────────────────────────────────────────────────────
  // Note: Usually requires code signing to work on macOS
  try {
    const { autoUpdater } = require('electron-updater');
    autoUpdater.checkForUpdatesAndNotify();
    
    autoUpdater.on('update-available', () => {
      console.log('[Updater] Update available. Downloading...');
    });
    
    autoUpdater.on('update-downloaded', () => {
      console.log('[Updater] Update downloaded. Ready to install.');
    });
  } catch (err) {
    console.error('[Updater] Failed to initialize:', err);
  }
});

// ── Cleanup on quit ───────────────────────────────────────────────────────────
app.on('before-quit', async () => {
  // Delete the disposable email account before quitting
  const emailSvc = getEmailService();
  if (emailSvc) {
    await emailSvc.cleanup().catch(() => {});
  }
  router?.cleanup();
  dohManager?.stop();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

