import React, { useState, useRef, useEffect } from 'react';
import { usePrivacyStore } from '../stores/privacyStore';
import type { Tab, RouteType } from '../types';

// ─── Props ────────────────────────────────────────────────────────────────────
interface NavigationBarProps {
  activeTab: Tab | undefined;
  addressValue: string;
  onAddressChange: (value: string) => void;
  onNavigate: (url: string) => void;
  onBack: () => void;
  onForward: () => void;
  onRefresh: () => void;
  onRotateIdentity: () => void;
  isDashboardOpen: boolean;
  onToggleDashboard: () => void;
  blockedTrackerCount: number;
  isMailOpen: boolean;
  onToggleMail: () => void;
  unreadMailCount: number;
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function NavigationBar({
  activeTab,
  addressValue,
  onAddressChange,
  onNavigate,
  onBack,
  onForward,
  onRefresh,
  onRotateIdentity,
  isDashboardOpen,
  onToggleDashboard,
  blockedTrackerCount,
  isMailOpen,
  onToggleMail,
  unreadMailCount,
}: NavigationBarProps): React.ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isFocused, setIsFocused] = useState(false);

  // Select all text on focus
  const handleFocus = () => {
    setIsFocused(true);
    setTimeout(() => inputRef.current?.select(), 0);
  };

  const handleBlur = () => setIsFocused(false);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      onNavigate(addressValue);
      inputRef.current?.blur();
    }
    if (e.key === 'Escape') {
      // Restore to current tab URL
      if (activeTab) onAddressChange(activeTab.url);
      inputRef.current?.blur();
    }
  };

  // Display URL: show clean version when not focused
  const displayUrl = isFocused
    ? addressValue
    : cleanUrl(addressValue);

  const isSecure = activeTab?.isSecure ?? false;
  const isLoading = activeTab?.isLoading ?? false;
  const score = activeTab?.anonymityScore ?? 0;
  const routeType = activeTab?.routeType ?? 'DIRECT';

  return (
    <nav
      className="drag-region flex items-center gap-2 px-3 border-b border-border bg-surface"
      style={{ height: 48, minHeight: 48 }}
    >
      {/* ── macOS traffic light spacer ─────────────────────────────────────── */}
      <div className="w-[68px] shrink-0" />

      {/* ── Nav Buttons ────────────────────────────────────────────────────── */}
      <div className="no-drag flex items-center gap-0.5 shrink-0">
        <NavButton
          onClick={onBack}
          title="Back"
          icon={
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 19l-7-7 7-7"
            />
          }
        />
        <NavButton
          onClick={onForward}
          title="Forward"
          icon={
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 5l7 7-7 7"
            />
          }
        />
        <NavButton
          onClick={onRefresh}
          title={isLoading ? 'Stop' : 'Refresh'}
          icon={
            isLoading ? (
              <g strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </g>
            ) : (
              <g strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <polyline points="23 4 23 10 17 10" />
                <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
              </g>
            )
          }
        />
      </div>

      {/* ── VPN Toggle ─────────────────────────────────────────────────────── */}
      <VpnButton />

      {/* ── Address Bar ────────────────────────────────────────────────────── */}
      <div
        className={`
          no-drag flex items-center flex-1 h-8 rounded-lg px-3 gap-2
          transition-all duration-200 min-w-0
          ${isFocused
            ? 'bg-background ring-1 ring-accent/50 shadow-[0_0_12px_rgba(0,212,255,0.1)]'
            : 'bg-background/60 hover:bg-background/80'
          }
        `}
      >
        {/* Padlock / Globe icon */}
        <span className="shrink-0 flex items-center">
          {isSecure ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#00FF9F" strokeWidth="2">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#4A5068" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <line x1="2" y1="12" x2="22" y2="12" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
          )}
        </span>

        <input
          ref={inputRef}
          type="text"
          value={isFocused ? addressValue : displayUrl}
          onChange={(e) => onAddressChange(e.target.value)}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          placeholder="Search or enter URL…"
          spellCheck={false}
          autoComplete="off"
          className="
            flex-1 bg-transparent text-[13px] text-text
            placeholder:text-text-muted outline-none
            selection:bg-accent/20 font-sans min-w-0
          "
        />

        {/* Loading spinner */}
        {isLoading && (
          <svg className="animate-spin-slow shrink-0" width="14" height="14" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10" stroke="#2A3048" strokeWidth="3" />
            <path d="M12 2a10 10 0 0 1 10 10" stroke="#00D4FF" strokeWidth="3" strokeLinecap="round" />
          </svg>
        )}
      </div>

      {/* ── Route Indicator ────────────────────────────────────────────────── */}
      <RouteIndicator routeType={routeType} />

      {/* ── Rotate Identity Button ─────────────────────────────────────────── */}
      <button
        onClick={onRotateIdentity}
        className="
          no-drag w-8 h-8 rounded-md flex items-center justify-center shrink-0
          text-text-secondary hover:text-accent hover:bg-accent-dim
          transition-all duration-200 active:scale-90
        "
        title="Rotate Identity (New Session)"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
        </svg>
      </button>

      {/* ── Privacy Dashboard Toggle ───────────────────────────────────────── */}
      <button
        onClick={onToggleDashboard}
        className={`
          no-drag w-8 h-8 rounded-md flex items-center justify-center shrink-0
          transition-all duration-200 active:scale-90
          ${isDashboardOpen
            ? 'text-accent bg-accent-dim shadow-[0_0_10px_rgba(0,212,255,0.15)]'
            : 'text-text-secondary hover:text-text hover:bg-surface-light'
          }
        `}
        title="Privacy Dashboard (Ctrl+Shift+P)"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          {isDashboardOpen && (
            <polyline points="9 12 11 14 15 10" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          )}
        </svg>
      </button>

      {/* ── Disposable Mail Toggle ──────────────────────────────────────── */}
      <button
        onClick={onToggleMail}
        className={`
          no-drag w-8 h-8 rounded-md flex items-center justify-center shrink-0 relative
          transition-all duration-200 active:scale-90
          ${isMailOpen
            ? 'text-purple-400 bg-purple-500/10 shadow-[0_0_10px_rgba(192,132,252,0.15)]'
            : 'text-text-secondary hover:text-text hover:bg-surface-light'
          }
        `}
        title="Disposable Inbox (Cmd+Shift+M)"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <path d="M22 7l-10 7L2 7" />
        </svg>
        {unreadMailCount > 0 && (
          <span className="
            absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] rounded-full
            bg-purple-500 text-[8px] text-white font-bold
            flex items-center justify-center px-0.5
            animate-pulse
          ">
            {unreadMailCount > 9 ? '9+' : unreadMailCount}
          </span>
        )}
      </button>

      {/* ── Tracker Block Count ────────────────────────────────────────────── */}
      <div 
        className="no-drag flex items-center gap-1.5 px-2 h-7 rounded bg-red-500/10 border border-red-500/20 text-red-400 shrink-0"
        title={`${blockedTrackerCount} trackers blocked in this session`}
      >
        <span className="text-[10px] font-bold">🚫 {blockedTrackerCount}</span>
      </div>

      {/* ── Settings Menu Button ───────────────────────────────────────────── */}
      <button
        className="
          no-drag w-8 h-8 rounded-md flex items-center justify-center shrink-0
          text-text-secondary hover:text-text hover:bg-surface-light
          transition-all duration-150 active:scale-90
        "
        title="Settings"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <line x1="4" y1="6" x2="20" y2="6" />
          <line x1="4" y1="12" x2="20" y2="12" />
          <line x1="4" y1="18" x2="20" y2="18" />
        </svg>
      </button>
    </nav>
  );
}

// ─── Nav Button ───────────────────────────────────────────────────────────────
function NavButton({
  onClick,
  title,
  icon,
}: {
  onClick: () => void;
  title: string;
  icon: React.ReactNode;
}): React.ReactElement {
  return (
    <button
      onClick={onClick}
      title={title}
      className="
        w-7 h-7 rounded-md flex items-center justify-center
        text-text-secondary hover:text-text hover:bg-surface-light
        transition-all duration-150 active:scale-90
      "
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor">
        {icon}
      </svg>
    </button>
  );
}

// ─── VPN Button ───────────────────────────────────────────────────────────────
function VpnButton(): React.ReactElement {
  const { routing, setRouting } = usePrivacyStore();
  const isVpnActive = routing === 'VPN';

  const toggleVpn = () => {
    if (!isVpnActive) {
      // Default Aegis Secure Node (US) for immediate protection
      setRouting('VPN', { proxyUrl: 'socks5://72.210.252.134:46164' });
    } else {
      setRouting('DIRECT');
    }
  };

  return (
    <button
      onClick={toggleVpn}
      className={`
        no-drag shrink-0 flex items-center gap-1.5 px-2.5 h-7 rounded-md
        select-none transition-all duration-300 group overflow-hidden
        ${isVpnActive 
          ? 'bg-accent/10 border border-accent/20 text-accent' 
          : 'bg-white/5 border border-white/10 text-text-muted hover:text-text hover:bg-white/10'
        }
      `}
      title={isVpnActive ? 'VPN Active — Click to Disable' : 'VPN Inactive — Click to Enable'}
    >
      <div className={`w-1.5 h-1.5 rounded-full ${isVpnActive ? 'bg-accent animate-pulse' : 'bg-text-muted'}`} />
      <span className="text-[10px] font-bold tracking-widest leading-none">VPN</span>
      
      <div className="max-w-0 group-hover:max-w-[80px] transition-all duration-500 ease-in-out">
        <span className="text-[10px] whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-300 ml-1">
          {isVpnActive ? 'PROTECTED' : 'ENABLE'}
        </span>
      </div>
    </button>
  );
}

// ─── Route Indicator ──────────────────────────────────────────────────────────
function RouteIndicator({ routeType }: { routeType: RouteType }): React.ReactElement {
  const config: Record<RouteType, { color: string; bg: string; icon: React.ReactNode }> = {
    TOR: {
      color: '#A78BFA',
      bg: 'rgba(167, 139, 250, 0.1)',
      icon: (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <circle cx="12" cy="12" r="3" />
          <circle cx="12" cy="12" r="7" strokeDasharray="4 3" />
          <circle cx="12" cy="12" r="11" strokeDasharray="2 3" />
        </svg>
      ),
    },
    VPN: {
      color: '#00D4FF',
      bg: 'rgba(0, 212, 255, 0.1)',
      icon: (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <polyline points="9 12 11 14 15 10" />
        </svg>
      ),
    },
    DIRECT: {
      color: '#FFB800',
      bg: 'rgba(255, 184, 0, 0.1)',
      icon: (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      ),
    },
  };

  const { color, bg, icon } = config[routeType];

  return (
    <div
      className="
        no-drag shrink-0 flex items-center gap-1.5 px-2.5 h-7 rounded-md
        select-none transition-all duration-200
      "
      style={{ backgroundColor: bg, color, border: `1px solid ${color}20`, outline: 'none' }}
      title={`Route: ${routeType}`}
    >
      {icon}
      <span className="text-2xs font-bold tracking-wider">{routeType}</span>
    </div>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function cleanUrl(url: string): string {
  if (!url || url.startsWith('data:')) return '';
  try {
    const u = new URL(url);
    // Strip protocol for display, keep hostname + path
    let display = u.hostname + u.pathname;
    if (display.endsWith('/')) display = display.slice(0, -1);
    if (u.search) display += u.search;
    return display;
  } catch {
    return url;
  }
}
