import { create } from 'zustand';
import { VaultEntry } from '../../../core/vault/vault-manager';

export interface VaultState {
  isLocked: boolean;
  entries: VaultEntry[];
  lastActivity: number;

  setLocked: (locked: boolean) => void;
  setEntries: (entries: VaultEntry[]) => void;
  updateActivity: () => void;
  
  // IPC Wrappers
  unlock: (password: string) => Promise<boolean>;
  lock: () => void;
  addEntry: (entry: Omit<VaultEntry, 'id' | 'createdAt'>) => Promise<void>;
  deleteEntry: (id: string) => Promise<void>;
  clearVault: () => Promise<void>;
}

export const useVaultStore = create<VaultState>((set, get) => ({
  isLocked: true,
  entries: [],
  lastActivity: Date.now(),

  setLocked: (locked) => set({ isLocked: locked }),
  setEntries: (entries) => set({ entries }),
  updateActivity: () => set({ lastActivity: Date.now() }),

  unlock: async (password: string) => {
    try {
      const data = await window.electronAPI.vault.unlock(password);
      if (data) {
        set({ isLocked: false, entries: data.entries });
        return true;
      }
      return false;
    } catch (err) {
      console.error('Vault unlock failed:', err);
      return false;
    }
  },

  lock: () => {
    window.electronAPI.vault.lock();
    set({ isLocked: true, entries: [] });
  },

  addEntry: async (entry) => {
    await window.electronAPI.vault.addEntry(entry);
    // Refresh
    const data = await window.electronAPI.vault.getEntries();
    set({ entries: data });
  },

  deleteEntry: async (id) => {
    await window.electronAPI.vault.deleteEntry(id);
    const data = await window.electronAPI.vault.getEntries();
    set({ entries: data });
  },

  clearVault: async () => {
    await window.electronAPI.vault.clearVault();
    set({ isLocked: true, entries: [] });
  }
}));
