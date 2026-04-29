import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

// ─── Types ────────────────────────────────────────────────────────────────────

interface MailAccount {
  id: string;
  address: string;
  createdAt: number;
}

interface MailMessage {
  id: string;
  from: { address: string; name: string };
  subject: string;
  intro: string;
  text: string;
  html: string[];
  seen: boolean;
  createdAt: string;
}

interface DisposableMailPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function DisposableMailPanel({
  isOpen,
  onClose,
}: DisposableMailPanelProps): React.ReactElement {
  const [account, setAccount] = useState<MailAccount | null>(null);
  const [messages, setMessages] = useState<MailMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRotating, setIsRotating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState<MailMessage | null>(null);
  const [messageBody, setMessageBody] = useState<string>('');
  const [unreadCount, setUnreadCount] = useState(0);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Load state on open ──────────────────────────────────────────────────

  useEffect(() => {
    if (!isOpen) return;

    const loadState = async () => {
      if (!window.electronAPI?.email) return;

      setIsLoading(true);
      try {
        const state = await window.electronAPI.email.getState();
        if (state.account) {
          setAccount(state.account);
          setMessages(state.messages || []);
          setUnreadCount((state.messages || []).filter((m: MailMessage) => !m.seen).length);
        } else {
          // No account yet — create one
          const res = await window.electronAPI.email.createAccount();
          if (res.success) {
            setAccount(res.account);
            setMessages([]);
          } else {
            setError(res.error || 'Failed to create inbox');
          }
        }
      } catch (err: any) {
        setError(err.message || 'Connection error');
      } finally {
        setIsLoading(false);
      }
    };

    loadState();
  }, [isOpen]);

  // ── Poll for messages while panel is open ───────────────────────────────

  useEffect(() => {
    if (!isOpen || !account) return;

    const fetchMsgs = async () => {
      if (!window.electronAPI?.email) return;
      try {
        const res = await window.electronAPI.email.fetchMessages();
        if (res.success) {
          setMessages(res.messages);
          setUnreadCount(res.messages.filter((m: MailMessage) => !m.seen).length);
        }
      } catch {}
    };

    // Fetch immediately, then poll
    fetchMsgs();
    pollRef.current = setInterval(fetchMsgs, 15_000);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [isOpen, account]);

  // ── Listen for push notifications ───────────────────────────────────────

  useEffect(() => {
    if (!window.electronAPI?.email) return;

    const cleanup1 = window.electronAPI.email.onNewMessages((newMsgs) => {
      setMessages(prev => {
        const existingIds = new Set(prev.map(m => m.id));
        const fresh = newMsgs.filter((m: MailMessage) => !existingIds.has(m.id));
        return [...fresh, ...prev];
      });
      setUnreadCount(prev => prev + newMsgs.length);
    });

    const cleanup2 = window.electronAPI.email.onTokenExpired(() => {
      setError('Inbox expired. Generate a new one.');
      setAccount(null);
    });

    return () => {
      cleanup1?.();
      cleanup2?.();
    };
  }, []);

  // ── Copy address ────────────────────────────────────────────────────────

  const handleCopy = useCallback(() => {
    if (!account) return;
    navigator.clipboard.writeText(account.address);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [account]);

  // ── Rotate account ─────────────────────────────────────────────────────

  const handleRotate = useCallback(async () => {
    if (!window.electronAPI?.email) return;

    setIsRotating(true);
    setError(null);
    setSelectedMessage(null);
    try {
      const res = await window.electronAPI.email.rotateAccount();
      if (res.success) {
        setAccount(res.account);
        setMessages([]);
        setUnreadCount(0);
      } else {
        setError(res.error || 'Failed to rotate');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsRotating(false);
    }
  }, []);

  // ── Read message ────────────────────────────────────────────────────────

  const handleReadMessage = useCallback(async (msg: MailMessage) => {
    if (!window.electronAPI?.email) return;

    setSelectedMessage(msg);
    try {
      const res = await window.electronAPI.email.readMessage(msg.id);
      if (res.success && res.message) {
        setMessageBody(res.message.text || res.message.html?.[0] || '(empty)');
        // Mark as seen locally
        setMessages(prev => prev.map(m =>
          m.id === msg.id ? { ...m, seen: true } : m
        ));
        setUnreadCount(prev => Math.max(0, prev - (msg.seen ? 0 : 1)));
      }
    } catch {}
  }, []);

  // ── Time ago helper ─────────────────────────────────────────────────────

  const timeAgo = (dateStr: string): string => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

  return (
    <AnimatePresence mode="wait">
      {isOpen && (
        <motion.aside
          key="mail-sidebar"
          initial={{ width: 0, opacity: 0 }}
          animate={{ width: 360, opacity: 1, transition: { duration: 0.32, ease: [0, 0, 0.2, 1] } }}
          exit={{ width: 0, opacity: 0, transition: { duration: 0.28, ease: [0.4, 0, 0.2, 1] } }}
          className="
            shrink-0 h-full overflow-hidden border-l border-white/[0.06]
            bg-[#0E1018]/95 backdrop-blur-xl
          "
          style={{ minWidth: 0 }}
        >
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0, transition: { delay: 0.1, duration: 0.25 } }}
            exit={{ opacity: 0, x: 24, transition: { duration: 0.15 } }}
            className="flex flex-col h-full w-[360px] overflow-hidden"
          >
            {/* ── Header ────────────────────────────────────────────── */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-purple-500/20 to-pink-500/20 flex items-center justify-center">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#C084FC" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="4" width="20" height="16" rx="2" />
                    <path d="M22 7l-10 7L2 7" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-[13px] font-semibold text-white/90 tracking-tight">Disposable Inbox</h2>
                  <p className="text-[10px] text-white/30 tracking-wide">EPHEMERAL • AUTO-DESTRUCT</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="w-6 h-6 rounded flex items-center justify-center text-white/30 hover:text-white/70 hover:bg-white/5 transition-all"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            {/* ── Address Card ──────────────────────────────────────── */}
            <div className="px-4 py-3">
              {isLoading ? (
                <div className="flex items-center gap-2 py-4">
                  <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" stroke="#333" strokeWidth="3" />
                    <path d="M12 2a10 10 0 0 1 10 10" stroke="#C084FC" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                  <span className="text-xs text-white/40">Generating inbox...</span>
                </div>
              ) : account ? (
                <div className="group relative">
                  <div className="
                    p-3 rounded-xl border border-white/[0.08]
                    bg-gradient-to-br from-purple-500/[0.05] to-pink-500/[0.05]
                    hover:border-purple-500/20 transition-all duration-300
                  ">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                      <span className="text-[10px] text-green-400/80 font-medium tracking-widest uppercase">ACTIVE INBOX</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <p className="text-sm font-mono text-purple-300 flex-1 truncate select-all">
                        {account.address}
                      </p>

                      {/* Copy button */}
                      <button
                        onClick={handleCopy}
                        className="
                          shrink-0 w-7 h-7 rounded-md flex items-center justify-center
                          text-white/30 hover:text-purple-300 hover:bg-purple-500/10
                          transition-all duration-200 active:scale-90
                        "
                        title="Copy address"
                      >
                        {copied ? (
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#4ade80" strokeWidth="2.5" strokeLinecap="round">
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        ) : (
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                            <rect x="9" y="9" width="13" height="13" rx="2" />
                            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                          </svg>
                        )}
                      </button>
                    </div>

                    {/* Rotate button */}
                    <button
                      onClick={handleRotate}
                      disabled={isRotating}
                      className="
                        mt-2.5 w-full py-1.5 rounded-lg text-[11px] font-medium
                        bg-white/[0.04] border border-white/[0.08]
                        text-white/50 hover:text-purple-300 hover:bg-purple-500/10 hover:border-purple-500/20
                        transition-all duration-300 active:scale-[0.98]
                        disabled:opacity-30 disabled:cursor-not-allowed
                        flex items-center justify-center gap-1.5
                      "
                      title="Generate a new address (destroys the current inbox)"
                    >
                      <svg
                        className={isRotating ? 'animate-spin' : ''}
                        width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
                      >
                        <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                        <path d="M3 3v5h5" />
                      </svg>
                      {isRotating ? 'Rotating...' : 'Generate New Address'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-center py-4">
                  <p className="text-xs text-red-400/70 mb-2">{error || 'No inbox available'}</p>
                  <button
                    onClick={handleRotate}
                    className="text-[11px] text-purple-400 hover:underline"
                  >
                    Create New Inbox
                  </button>
                </div>
              )}
            </div>

            {/* ── Error Banner ──────────────────────────────────────── */}
            <AnimatePresence>
              {error && account && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="px-4"
                >
                  <div className="p-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-300 text-[11px] mb-2">
                    {error}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* ── Message List ──────────────────────────────────────── */}
            <div className="flex-1 overflow-y-auto px-4 pb-4 custom-scrollbar">
              {selectedMessage ? (
                /* ── Message Detail View ─────────────────────────── */
                <motion.div
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex flex-col gap-3"
                >
                  <button
                    onClick={() => { setSelectedMessage(null); setMessageBody(''); }}
                    className="flex items-center gap-1 text-[11px] text-white/40 hover:text-white/70 transition-colors self-start"
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M15 18l-6-6 6-6" />
                    </svg>
                    Back to inbox
                  </button>

                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-white/90">{selectedMessage.subject}</h3>
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-gradient-to-br from-purple-500/30 to-pink-500/30 flex items-center justify-center text-[10px] text-purple-300 font-bold">
                        {(selectedMessage.from.name || selectedMessage.from.address)[0]?.toUpperCase()}
                      </div>
                      <div>
                        <p className="text-[11px] text-white/70 font-medium">
                          {selectedMessage.from.name || selectedMessage.from.address}
                        </p>
                        <p className="text-[10px] text-white/30">{selectedMessage.from.address}</p>
                      </div>
                      <span className="text-[10px] text-white/20 ml-auto">{timeAgo(selectedMessage.createdAt)}</span>
                    </div>
                  </div>

                  <div className="
                    p-3 rounded-xl border border-white/[0.06]
                    bg-white/[0.02] text-[12px] text-white/70
                    leading-relaxed whitespace-pre-wrap break-words
                    max-h-[400px] overflow-y-auto custom-scrollbar
                  ">
                    {messageBody || 'Loading...'}
                  </div>
                </motion.div>
              ) : (
                /* ── Inbox List ───────────────────────────────────── */
                <>
                  <div className="flex items-center justify-between py-2 mb-1">
                    <span className="text-[10px] text-white/30 uppercase tracking-widest font-semibold">
                      Inbox {messages.length > 0 && `(${messages.length})`}
                    </span>
                    {unreadCount > 0 && (
                      <span className="text-[10px] bg-purple-500/20 text-purple-300 px-1.5 py-0.5 rounded-full font-bold">
                        {unreadCount} new
                      </span>
                    )}
                  </div>

                  {messages.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-12 text-center">
                      <div className="w-12 h-12 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center mb-3">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#4A5068" strokeWidth="1.5">
                          <rect x="2" y="4" width="20" height="16" rx="2" />
                          <path d="M22 7l-10 7L2 7" />
                        </svg>
                      </div>
                      <p className="text-xs text-white/30 mb-1">No messages yet</p>
                      <p className="text-[10px] text-white/15 max-w-[200px]">
                        Use the address above to receive emails. They'll appear here in real-time.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {messages.map((msg) => (
                        <button
                          key={msg.id}
                          onClick={() => handleReadMessage(msg)}
                          className="
                            w-full text-left p-3 rounded-xl
                            border border-transparent
                            hover:border-white/[0.06] hover:bg-white/[0.03]
                            transition-all duration-200
                            group
                          "
                        >
                          <div className="flex items-start gap-2.5">
                            {/* Unread dot */}
                            <div className="mt-1.5 shrink-0">
                              {!msg.seen ? (
                                <div className="w-2 h-2 rounded-full bg-purple-400" />
                              ) : (
                                <div className="w-2 h-2 rounded-full bg-white/10" />
                              )}
                            </div>

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between mb-0.5">
                                <span className={`text-[11px] font-medium truncate ${!msg.seen ? 'text-white/90' : 'text-white/50'}`}>
                                  {msg.from.name || msg.from.address}
                                </span>
                                <span className="text-[10px] text-white/20 shrink-0 ml-2">
                                  {timeAgo(msg.createdAt)}
                                </span>
                              </div>
                              <p className={`text-[11px] truncate ${!msg.seen ? 'text-white/70' : 'text-white/40'}`}>
                                {msg.subject}
                              </p>
                              <p className="text-[10px] text-white/20 truncate mt-0.5">
                                {msg.intro}
                              </p>
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* ── Footer ────────────────────────────────────────────── */}
            <div className="px-4 py-2 border-t border-white/[0.06]">
              <div className="flex items-center gap-1.5">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#C084FC" strokeWidth="2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                <span className="text-[9px] text-white/20">
                  Powered by mail.tm • Address auto-destructs on close
                </span>
              </div>
            </div>
          </motion.div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
