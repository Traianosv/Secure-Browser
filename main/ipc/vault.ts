import { ipcMain } from 'electron';
import { VaultManager, VaultData } from '../../core/vault/vault-manager';

export function registerVaultHandlers(vaultManager: VaultManager): void {
  let masterPassword = '';

  ipcMain.handle('vault:unlock', async (_event, password) => {
    try {
      const data = await vaultManager.load(password);
      masterPassword = password; // Session only
      return data;
    } catch (err) {
      return null;
    }
  });

  ipcMain.handle('vault:lock', () => {
    masterPassword = '';
    return true;
  });

  ipcMain.handle('vault:get-entries', async () => {
    if (!masterPassword) throw new Error('Vault is locked');
    const data = await vaultManager.load(masterPassword);
    return data.entries;
  });

  ipcMain.handle('vault:add-entry', async (_event, entry) => {
    if (!masterPassword) throw new Error('Vault is locked');
    const data = await vaultManager.load(masterPassword);
    const newEntry = {
      ...entry,
      id: Math.random().toString(36).substring(7),
      createdAt: Date.now()
    };
    data.entries.push(newEntry);
    await vaultManager.save(data, masterPassword);
    return newEntry;
  });

  ipcMain.handle('vault:delete-entry', async (_event, id) => {
    if (!masterPassword) throw new Error('Vault is locked');
    const data = await vaultManager.load(masterPassword);
    data.entries = data.entries.filter(e => e.id !== id);
    await vaultManager.save(data, masterPassword);
    return true;
  });

  ipcMain.handle('vault:clear', async () => {
    await vaultManager.clear();
    masterPassword = '';
    return true;
  });
}
