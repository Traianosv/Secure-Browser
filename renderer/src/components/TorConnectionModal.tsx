import React, { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

// ─── Types ────────────────────────────────────────────────────────────────────

interface TorConnectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCancel: () => void;
}

interface BootstrapState {
  phase: 'checking' | 'connecting' | 'connected' | 'error' | 'not-installed';
  percent: number;
  message: string;
  error: string | null;
}

// ─── Animations ───────────────────────────────────────────────────────────────

const overlayVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1 },
};

const modalVariants = {
  hidden: { opacity: 0, scale: 0.9, y: 20 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { type: 'spring', damping: 25, stiffness: 300 },
  },
  exit: {
    opacity: 0,
    scale: 0.95,
    y: 10,
    transition: { duration: 0.2 },
  },
};

// ─── Onion SVG Icon ───────────────────────────────────────────────────────────

function TorIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Outer ring */}
      <circle cx="24" cy="24" r="22" stroke="currentColor" strokeWidth="1.5" opacity="0.3" />
      {/* Middle ring */}
      <circle cx="24" cy="24" r="16" stroke="currentColor" strokeWidth="1.5" opacity="0.5" />
      {/* Inner ring */}
      <circle cx="24" cy="24" r="10" stroke="currentColor" strokeWidth="1.5" opacity="0.7" />
      {/* Core */}
      <circle cx="24" cy="24" r="4" fill="currentColor" />
    </svg>
  );
}

// ─── Ring Progress ────────────────────────────────────────────────────────────

function ProgressRing({ percent }: { percent: number }) {
  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percent / 100) * circumference;

  return (
    <svg className="w-40 h-40" viewBox="0 0 140 140">
      {/* Track */}
      <circle
        cx="70"
        cy="70"
        r={radius}
        fill="none"
        stroke="rgba(255,255,255,0.06)"
        strokeWidth="6"
      />
      {/* Animated progress arc */}
      <motion.circle
        cx="70"
        cy="70"
        r={radius}
        fill="none"
        stroke="url(#torGradient)"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        transform="rotate(-90 70 70)"
        initial={{ strokeDashoffset: circumference }}
        animate={{ strokeDashoffset: offset }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
      />
      {/* Gradient definition */}
      <defs>
        <linearGradient id="torGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#7B2FBE" />
          <stop offset="100%" stopColor="#00D4FF" />
        </linearGradient>
      </defs>
      {/* Center text */}
      <text
        x="70"
        y="66"
        textAnchor="middle"
        className="fill-text-primary"
        style={{
          fontSize: '28px',
          fontWeight: 700,
          fontFamily: 'Inter, sans-serif',
        }}
      >
        {percent}%
      </text>
      <text
        x="70"
        y="86"
        textAnchor="middle"
        className="fill-text-muted"
        style={{
          fontSize: '10px',
          fontWeight: 500,
          fontFamily: 'Inter, sans-serif',
          textTransform: 'uppercase',
          letterSpacing: '1.5px',
        }}
      >
        Bootstrap
      </text>
    </svg>
  );
}

// ─── Pulsing Dots ─────────────────────────────────────────────────────────────

function PulsingDots() {
  return (
    <span className="inline-flex gap-1 ml-1">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="w-1 h-1 rounded-full bg-accent"
          animate={{ opacity: [0.2, 1, 0.2] }}
          transition={{
            duration: 1.2,
            repeat: Infinity,
            delay: i * 0.2,
          }}
        />
      ))}
    </span>
  );
}

// ─── Phase-specific messages ──────────────────────────────────────────────────

const PHASE_MESSAGES: Record<string, string[]> = {
  checking: [
    'Locating Tor binary...',
    'Checking system configuration...',
  ],
  connecting: [
    'Building circuits through the Tor network...',
    'Establishing encrypted relay connections...',
    'Negotiating directory consensus...',
    'Creating exit node path...',
  ],
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function TorConnectionModal({
  isOpen,
  onClose,
  onCancel,
}: TorConnectionModalProps): React.ReactElement | null {
  const [state, setState] = useState<BootstrapState>({
    phase: 'checking',
    percent: 0,
    message: 'Initializing...',
    error: null,
  });

  // ── Connect to Tor via IPC ──────────────────────────────────────────────
  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;

    const connect = async () => {
      // Safety check for browser environment
      if (!window.electronAPI?.routing) {
        setState({
          phase: 'error',
          percent: 0,
          message: 'Connection failed',
          error: 'Electron routing bridge not found. Are you running in a standard browser?',
        });
        return;
      }

      // Phase 1: Start Tor connection
      setState({ phase: 'connecting', percent: 0, message: 'Starting Tor process...', error: null });

      try {
        if (cancelled) return;

        // Phase 2: Start Tor connection
        setState({ phase: 'connecting', percent: 0, message: 'Starting Tor process...', error: null });

        // Listen for progress events
        const cleanupProgress = window.electronAPI.routing.onTorProgress((p) => {
          if (cancelled) return;
          setState((prev) => ({
            ...prev,
            phase: 'connecting',
            percent: p.percent,
            message: p.message || prev.message,
          }));
        });

        const cleanupConnected = window.electronAPI.routing.onTorConnected(() => {
          if (cancelled) return;
          setState({
            phase: 'connected',
            percent: 100,
            message: 'Connected to Tor network',
            error: null,
          });
          // Auto-close after a brief success display
          setTimeout(() => {
            if (!cancelled) onClose();
          }, 1500);
        });

        const cleanupError = window.electronAPI.routing.onTorError((err) => {
          if (cancelled) return;
          setState({
            phase: 'error',
            percent: 0,
            message: 'Connection failed',
            error: err,
          });
        });

        // Trigger the connection
        await window.electronAPI.routing.setMode('TOR');

        // Cleanup listeners
        return () => {
          cleanupProgress();
          cleanupConnected();
          cleanupError();
        };
      } catch (err: any) {
        if (!cancelled) {
          setState({
            phase: 'error',
            percent: 0,
            message: 'Connection failed',
            error: err.message || 'Unknown error',
          });
        }
      }
    };

    const cleanup = connect();

    return () => {
      cancelled = true;
      cleanup?.then((fn) => fn?.());
    };
  }, [isOpen]);

  // ── Cancel handler ──────────────────────────────────────────────────────
  const handleCancel = useCallback(async () => {
    try {
      await window.electronAPI.routing.stopTor();
    } catch {
      // Best effort
    }
    onCancel();
  }, [onCancel]);

  // ── Retry handler ───────────────────────────────────────────────────────
  const handleRetry = useCallback(async () => {
    if (!window.electronAPI?.routing) return;
    
    setState({ phase: 'connecting', percent: 0, message: 'Retrying connection...', error: null });
    try {
      // Force stop any hanging process first
      await window.electronAPI.routing.stopTor();
      // Then set mode again
      await window.electronAPI.routing.setMode('TOR');
    } catch (err: any) {
      setState({
        phase: 'error',
        percent: 0,
        message: 'Connection failed',
        error: err.message || 'Unknown error',
      });
    }
  }, []);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center"
          variants={overlayVariants}
          initial="hidden"
          animate="visible"
          exit="hidden"
        >
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={state.phase === 'error' || state.phase === 'not-installed' ? handleCancel : undefined}
          />

          {/* Modal */}
          <motion.div
            className="relative w-[420px] rounded-2xl overflow-hidden"
            variants={modalVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            style={{
              background: 'linear-gradient(180deg, #1A1D26 0%, #12141A 100%)',
              border: '1px solid rgba(255,255,255,0.07)',
              boxShadow: '0 25px 60px rgba(0,0,0,0.5), 0 0 40px rgba(123,47,190,0.1)',
            }}
          >
            {/* Top glow accent */}
            <div
              className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-[2px]"
              style={{
                background: 'linear-gradient(90deg, transparent, #7B2FBE, #00D4FF, #7B2FBE, transparent)',
              }}
            />

            {/* Content */}
            <div className="px-8 pt-8 pb-6 flex flex-col items-center">
              {/* Header */}
              <div className="flex items-center gap-3 mb-6">
                <TorIcon className="w-8 h-8 text-purple-400" />
                <h2 className="text-lg font-semibold text-white tracking-wide">
                  Tor Network
                </h2>
              </div>

              {/* Progress Ring */}
              {(state.phase === 'checking' || state.phase === 'connecting') && (
                <div className="mb-5">
                  <ProgressRing percent={state.percent} />
                </div>
              )}

              {/* Connected animation */}
              {state.phase === 'connected' && (
                <motion.div
                  className="mb-5 flex flex-col items-center"
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', damping: 15 }}
                >
                  <div className="w-20 h-20 rounded-full bg-green-500/10 flex items-center justify-center mb-3">
                    <motion.svg
                      className="w-10 h-10 text-green-400"
                      viewBox="0 0 24 24"
                      fill="none"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.5, delay: 0.2 }}
                    >
                      <motion.path
                        d="M5 13l4 4L19 7"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.5, delay: 0.2 }}
                      />
                    </motion.svg>
                  </div>
                  <p className="text-green-400 font-semibold text-sm">Circuit Established</p>
                </motion.div>
              )}

              {/* Error state */}
              {(state.phase === 'error' || state.phase === 'not-installed') && (
                <motion.div
                  className="mb-5 flex flex-col items-center"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                >
                  <div className="w-20 h-20 rounded-full bg-red-500/10 flex items-center justify-center mb-3">
                    <svg className="w-10 h-10 text-red-400" viewBox="0 0 24 24" fill="none">
                      <path
                        d="M12 9v4M12 17h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                  <p className="text-red-400 font-semibold text-sm mb-1">
                    {state.phase === 'not-installed' ? 'Tor Not Found' : 'Connection Failed'}
                  </p>
                </motion.div>
              )}

              {/* Status message */}
              <div className="text-center mb-6 min-h-[40px] flex flex-col items-center justify-center">
                <p className="text-white/70 text-sm leading-relaxed flex items-center">
                  {state.message}
                  {(state.phase === 'checking' || state.phase === 'connecting') && <PulsingDots />}
                </p>
                {state.error && (
                  <p className="text-red-400/70 text-xs mt-2 max-w-[320px]">
                    {state.error}
                  </p>
                )}
                {state.phase === 'not-installed' && (
                  <div className="mt-4 p-3 rounded-lg bg-white/5 border border-white/10 text-left w-full">
                    <p className="text-[10px] text-white/40 uppercase tracking-widest mb-2 font-semibold">Recommended Fix</p>
                    <p className="text-xs text-white/70 leading-relaxed">
                      On macOS, the easiest way is using Homebrew:
                      <code className="block mt-1.5 p-1.5 rounded bg-black/40 text-purple-300 font-mono text-[10px]">
                        brew install tor
                      </code>
                    </p>
                    <p className="text-xs text-white/70 mt-3 leading-relaxed">
                      Or download the <strong>Tor Browser</strong> from torproject.org and Aegis will find it automatically.
                    </p>
                  </div>
                )}
              </div>

              {/* Progress bar (only during connecting) */}
              {state.phase === 'connecting' && (
                <div className="w-full mb-6">
                  <div className="w-full h-1 rounded-full bg-white/5 overflow-hidden">
                    <motion.div
                      className="h-full rounded-full"
                      style={{
                        background: 'linear-gradient(90deg, #7B2FBE, #00D4FF)',
                      }}
                      initial={{ width: '0%' }}
                      animate={{ width: `${state.percent}%` }}
                      transition={{ duration: 0.3, ease: 'easeOut' }}
                    />
                  </div>
                  <div className="flex justify-between mt-2">
                    <span className="text-[10px] text-white/30 uppercase tracking-wider">
                      Bootstrap
                    </span>
                    <span className="text-[10px] text-white/50 font-mono">
                      {state.percent}%
                    </span>
                  </div>
                </div>
              )}

              {/* Relay info (during connecting) */}
              {state.phase === 'connecting' && state.percent > 0 && (
                <div className="w-full grid grid-cols-3 gap-3 mb-6">
                  {['Guard', 'Middle', 'Exit'].map((relay, i) => {
                    const active = state.percent >= (i + 1) * 30;
                    return (
                      <div
                        key={relay}
                        className="flex flex-col items-center p-2 rounded-lg"
                        style={{
                          background: active ? 'rgba(123,47,190,0.08)' : 'rgba(255,255,255,0.02)',
                          border: `1px solid ${active ? 'rgba(123,47,190,0.2)' : 'rgba(255,255,255,0.04)'}`,
                        }}
                      >
                        <div
                          className="w-2 h-2 rounded-full mb-1.5"
                          style={{
                            background: active ? '#7B2FBE' : 'rgba(255,255,255,0.15)',
                            boxShadow: active ? '0 0 8px rgba(123,47,190,0.5)' : 'none',
                          }}
                        />
                        <span className="text-[10px] text-white/50 uppercase tracking-wider">
                          {relay}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Action buttons */}
              <div className="flex gap-3 w-full">
                {(state.phase === 'error' || state.phase === 'not-installed') && (
                  <>
                    <button
                      onClick={handleCancel}
                      className="flex-1 px-4 py-2.5 rounded-xl text-sm font-medium
                        text-white/70 hover:text-white transition-colors
                        bg-white/5 hover:bg-white/10 border border-white/5"
                    >
                      Use Direct
                    </button>
                    {state.phase === 'error' && (
                      <button
                        onClick={handleRetry}
                        className="flex-1 px-4 py-2.5 rounded-xl text-sm font-medium
                          text-white transition-colors"
                        style={{
                          background: 'linear-gradient(135deg, #7B2FBE 0%, #5B21B6 100%)',
                        }}
                      >
                        Retry
                      </button>
                    )}
                  </>
                )}

                {(state.phase === 'checking' || state.phase === 'connecting') && (
                  <button
                    onClick={handleCancel}
                    className="flex-1 px-4 py-2.5 rounded-xl text-sm font-medium
                      text-white/50 hover:text-white/80 transition-colors
                      bg-white/5 hover:bg-white/8 border border-white/5"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>

            {/* Bottom padding for breathing room */}
            <div className="h-2" />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
