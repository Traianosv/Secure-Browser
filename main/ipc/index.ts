import { app, BrowserWindow, ipcMain } from 'electron';

/**
 * Register all IPC handlers for the main process.
 * Keep each domain in its own file and import + call its register function here.
 */
export function registerIpcHandlers(): void {
  // ── App info ─────────────────────────────────────────────────────────────
  ipcMain.handle('app:get-version', () => {
    return app.getVersion();
  });

  // ── Window controls ───────────────────────────────────────────────────────
  ipcMain.on('app:minimize', () => {
    BrowserWindow.getFocusedWindow()?.minimize();
  });

  ipcMain.on('app:maximize', () => {
    const win = BrowserWindow.getFocusedWindow();
    if (win) {
      win.isMaximized() ? win.unmaximize() : win.maximize();
    }
  });

  ipcMain.on('app:close', () => {
    BrowserWindow.getFocusedWindow()?.close();
  });

  // NOTE: Routing IPC handlers are registered separately via
  // registerRoutingHandlers() in main/index.ts because they
  // require a Router instance that depends on session APIs.
}
