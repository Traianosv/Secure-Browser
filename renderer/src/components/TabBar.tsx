import React, { useRef, useEffect } from 'react';
import type { Tab } from '../types';

// ─── Props ────────────────────────────────────────────────────────────────────
interface TabBarProps {
  tabs: Tab[];
  activeTabId: string;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onNewTab: () => void;
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function TabBar({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onNewTab,
}: TabBarProps): React.ReactElement {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Scroll new tabs into view
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollLeft = scrollRef.current.scrollWidth;
    }
  }, [tabs.length]);

  return (
    <div className="flex items-stretch bg-surface border-b border-border" style={{ height: 38, minHeight: 38 }}>
      {/* ── Scrollable tab strip ───────────────────────────────────────────── */}
      <div
        ref={scrollRef}
        className="flex items-stretch flex-1 overflow-x-auto no-scrollbar"
      >
        {tabs.map((tab) => (
          <TabItem
            key={tab.id}
            tab={tab}
            isActive={tab.id === activeTabId}
            onSelect={() => onSelectTab(tab.id)}
            onClose={() => onCloseTab(tab.id)}
            canClose={tabs.length > 1}
          />
        ))}
      </div>

      {/* ── New Tab Button ─────────────────────────────────────────────────── */}
      <button
        onClick={onNewTab}
        title="New Identity Tab"
        className="
          no-drag shrink-0 w-9 flex items-center justify-center
          text-text-muted hover:text-accent hover:bg-surface-light
          transition-all duration-150 active:scale-90
          border-l border-border
        "
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      </button>
    </div>
  );
}

// ─── Single Tab ───────────────────────────────────────────────────────────────
interface TabItemProps {
  tab: Tab;
  isActive: boolean;
  onSelect: () => void;
  onClose: () => void;
  canClose: boolean;
}

function TabItem({ tab, isActive, onSelect, onClose, canClose }: TabItemProps): React.ReactElement {
  const handleClose = (e: React.MouseEvent) => {
    e.stopPropagation();
    onClose();
  };

  return (
    <div
      onClick={onSelect}
      className={`
        no-drag group flex items-center gap-2 px-3 min-w-[120px] max-w-[220px]
        cursor-pointer select-none transition-all duration-150
        border-r border-border/50 relative
        ${isActive
          ? 'bg-background text-text'
          : 'bg-transparent text-text-secondary hover:bg-surface-light hover:text-text'
        }
      `}
    >
      {/* ── Colored left border ────────────────────────────────────────────── */}
      <div
        className="absolute left-0 top-[6px] bottom-[6px] w-[3px] rounded-r-full transition-opacity duration-200"
        style={{
          backgroundColor: tab.color,
          opacity: isActive ? 1 : 0.4,
          boxShadow: isActive ? `0 0 8px ${tab.color}40` : 'none',
        }}
      />

      {/* ── Icon / Favicon ────────────────────────────────────────────────── */}
      {tab.favicon ? (
        <img src={tab.favicon} className="shrink-0 ml-1 rounded-sm w-3.5 h-3.5" alt="" />
      ) : (
        <svg
          className="shrink-0 ml-1"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke={isActive ? tab.color : 'currentColor'}
          strokeWidth="2"
          style={{ opacity: isActive ? 1 : 0.5 }}
        >
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      )}

      {/* ── Title ──────────────────────────────────────────────────────────── */}
      <span className="flex-1 text-xs font-medium truncate">
        {tab.isLoading ? 'Loading…' : tab.title}
      </span>

      {/* ── Close button ───────────────────────────────────────────────────── */}
      {canClose && (
        <button
          onClick={handleClose}
          className="
            shrink-0 w-4 h-4 rounded-sm flex items-center justify-center
            opacity-0 group-hover:opacity-60 hover:!opacity-100
            hover:bg-danger/20 hover:text-danger
            transition-all duration-100
          "
          title="Close tab"
        >
          <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      )}

      {/* ── Active indicator line at bottom ─────────────────────────────────── */}
      {isActive && (
        <div
          className="absolute bottom-0 left-2 right-2 h-[2px] rounded-full"
          style={{ backgroundColor: tab.color, boxShadow: `0 0 6px ${tab.color}60` }}
        />
      )}
    </div>
  );
}
