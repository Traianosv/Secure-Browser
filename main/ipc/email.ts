/**
 * main/ipc/email.ts
 *
 * IPC handlers for the disposable email subsystem.
 * Bridges the DisposableEmailService with the renderer process.
 */

import { ipcMain, BrowserWindow } from 'electron';
import { DisposableEmailService, MailAccount, MailMessage } from '../../core/email/disposable-email';

let emailService: DisposableEmailService | null = null;

/**
 * Initialize the email IPC handlers and create the service instance.
 */
export function registerEmailHandlers(): DisposableEmailService {
  emailService = new DisposableEmailService();

  // Forward new-message events to the renderer
  emailService.on('new-messages', (messages: MailMessage[]) => {
    const win = BrowserWindow.getAllWindows()[0];
    if (win) {
      win.webContents.send('email:new-messages', messages);
    }
  });

  emailService.on('token-expired', () => {
    const win = BrowserWindow.getAllWindows()[0];
    if (win) {
      win.webContents.send('email:token-expired');
    }
  });

  // ── Create a new disposable account ─────────────────────────────────────
  ipcMain.handle('email:create-account', async () => {
    if (!emailService) throw new Error('Email service not initialized');

    try {
      const account = await emailService.createAccount();
      return { success: true, account };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  // ── Get current account info ────────────────────────────────────────────
  ipcMain.handle('email:get-account', async () => {
    if (!emailService) return { account: null };
    return { account: emailService.account };
  });

  // ── Fetch messages ──────────────────────────────────────────────────────
  ipcMain.handle('email:fetch-messages', async () => {
    if (!emailService) return { messages: [] };

    try {
      const messages = await emailService.fetchMessages();
      return { success: true, messages };
    } catch (err: any) {
      return { success: false, error: err.message, messages: [] };
    }
  });

  // ── Read a single message (full body) ───────────────────────────────────
  ipcMain.handle('email:read-message', async (_event, messageId: string) => {
    if (!emailService) return { message: null };

    try {
      const message = await emailService.readMessage(messageId);
      return { success: true, message };
    } catch (err: any) {
      return { success: false, error: err.message, message: null };
    }
  });

  // ── Rotate account (delete old, create new) ────────────────────────────
  ipcMain.handle('email:rotate-account', async () => {
    if (!emailService) throw new Error('Email service not initialized');

    try {
      await emailService.deleteAccount();
      const account = await emailService.createAccount();
      return { success: true, account };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  // ── Delete account ─────────────────────────────────────────────────────
  ipcMain.handle('email:delete-account', async () => {
    if (!emailService) return;
    await emailService.deleteAccount();
    return { success: true };
  });

  // ── Get full state ─────────────────────────────────────────────────────
  ipcMain.handle('email:get-state', async () => {
    if (!emailService) return { account: null, messages: [] };
    return emailService.getState();
  });

  return emailService;
}

/**
 * Get the service instance for cleanup on quit.
 */
export function getEmailService(): DisposableEmailService | null {
  return emailService;
}
