import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useVaultStore } from '../stores/vaultStore';

export const IdentityVaultModal: React.FC<{ 
  isOpen: boolean; 
  onClose: () => void;
  onSaveCurrentIdentity?: () => void;
}> = ({ isOpen, onClose, onSaveCurrentIdentity }) => {
  const { isLocked, entries, unlock, lock, deleteEntry } = useVaultStore();
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);
  const [isUnlocking, setIsUnlocking] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setPassword('');
      setError(false);
    }
  }, [isOpen]);

  // ── Auto-lock after 5 mins of inactivity ────────────────────────────────
  useEffect(() => {
    let timer: NodeJS.Timeout;
    const resetTimer = () => {
      if (!isLocked) {
        clearTimeout(timer);
        timer = setTimeout(() => {
          lock();
          console.log('[Vault] Auto-locked due to inactivity');
        }, 5 * 60 * 1000); // 5 minutes
      }
    };

    if (!isLocked) {
      window.addEventListener('mousemove', resetTimer);
      window.addEventListener('keydown', resetTimer);
      resetTimer();
    }

    return () => {
      window.removeEventListener('mousemove', resetTimer);
      window.removeEventListener('keydown', resetTimer);
      clearTimeout(timer);
    };
  }, [isLocked, lock]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUnlocking(true);
    setError(false);
    const success = await unlock(password);
    if (success) {
      setPassword('');
    } else {
      setError(true);
      setTimeout(() => setError(false), 2000);
    }
    setIsUnlocking(false);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
      />
      
      <motion.div
        initial={{ scale: 0.95, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0, y: 20 }}
        className="relative w-full max-w-lg bg-[#0D1117] border border-white/10 rounded-3xl shadow-2xl overflow-hidden"
      >
        <div className="p-8">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-teal-500/10 rounded-2xl flex items-center justify-center">
                <svg className="w-6 h-6 text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <div>
                <h2 className="text-xl font-bold text-white">Identity Vault</h2>
                <p className="text-sm text-gray-500">{isLocked ? 'Encrypted with AES-256' : 'Unlocked session'}</p>
              </div>
            </div>
            {!isLocked && (
              <button 
                onClick={lock}
                className="text-xs text-red-400 hover:text-red-300 transition-colors uppercase tracking-widest font-semibold"
              >
                Lock Vault
              </button>
            )}
          </div>

          <AnimatePresence mode="wait">
            {isLocked ? (
              <motion.form
                key="locked"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                onSubmit={handleUnlock}
                className="space-y-6"
              >
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Master Password</label>
                  <input
                    autoFocus
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password to decrypt..."
                    className={`w-full bg-white/5 border ${error ? 'border-red-500/50' : 'border-white/10'} rounded-2xl p-4 text-white placeholder-gray-600 focus:outline-none focus:border-teal-500/50 transition-all`}
                  />
                </div>
                <button
                  type="submit"
                  disabled={isUnlocking}
                  className="w-full bg-teal-500 hover:bg-teal-400 disabled:bg-gray-700 text-white font-bold py-4 rounded-2xl transition-all shadow-lg shadow-teal-500/20"
                >
                  {isUnlocking ? 'Decrypting...' : 'Unlock Vault'}
                </button>
              </motion.form>
            ) : (
              <motion.div
                key="unlocked"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-4 max-h-[400px] overflow-auto pr-2 custom-scrollbar"
              >
                <div className="flex gap-2">
                   <button 
                     onClick={onSaveCurrentIdentity}
                     className="flex-1 bg-white/5 hover:bg-white/10 border border-white/5 text-[10px] font-bold text-teal-400 py-3 rounded-xl transition-all uppercase tracking-widest"
                   >
                     + Save Current Tab Identity
                   </button>
                </div>

                {entries.length === 0 ? (
                  <div className="text-center py-12 text-gray-500 italic">No saved identities found</div>
                ) : (
                  entries.map((entry) => (
                    <div key={entry.id} className="group p-4 bg-white/5 border border-white/5 rounded-2xl hover:border-white/10 transition-all">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-teal-400 uppercase tracking-tighter">{entry.type}</span>
                        <div className="flex items-center space-x-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button onClick={() => deleteEntry(entry.id)} className="p-1 hover:text-red-400 text-gray-500">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      </div>
                      <h4 className="text-white font-medium mb-1">{entry.label}</h4>
                      <div className="flex items-center justify-between">
                        <code className="text-xs text-gray-400 truncate max-w-[200px]">{JSON.stringify(entry.data)}</code>
                        <button 
                          onClick={() => copyToClipboard(JSON.stringify(entry.data))}
                          className="text-[10px] text-teal-500 font-bold hover:underline"
                        >
                          COPY
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
};
