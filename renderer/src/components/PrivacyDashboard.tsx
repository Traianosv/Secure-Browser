import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type {
  PrivacyDashboardData,
  PrivacyWarning,
  FingerprintItem,
  RouteType,
} from '../types';

// ─── Props ────────────────────────────────────────────────────────────────────
interface PrivacyDashboardProps {
  isOpen: boolean;
  onClose: () => void;
  onDismissWarning: (id: string) => void;
  data: PrivacyDashboardData;
  onExportReport?: () => void;
}

// ─── Sidebar animation config ─────────────────────────────────────────────────
const sidebarVariants = {
  hidden: {
    width: 0,
    opacity: 0,
    transition: { duration: 0.28, ease: [0.4, 0, 0.2, 1] as [number, number, number, number] },
  },
  visible: {
    width: 320,
    opacity: 1,
    transition: { duration: 0.32, ease: [0, 0, 0.2, 1] as [number, number, number, number] },
  },
};

const contentVariants = {
  hidden: { opacity: 0, x: 24 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { delay: 0.1, duration: 0.25, ease: 'easeOut' as const },
  },
  exit: {
    opacity: 0,
    x: 24,
    transition: { duration: 0.15 },
  },
};

// ─── Component ────────────────────────────────────────────────────────────────
export default function PrivacyDashboard({
  isOpen,
  onClose,
  onDismissWarning,
  data,
  onExportReport,
}: PrivacyDashboardProps): React.ReactElement {
  return (
    <AnimatePresence mode="wait">
      {isOpen && (
        <motion.aside
          key="privacy-sidebar"
          variants={sidebarVariants}
          initial="hidden"
          animate="visible"
          exit="hidden"
          className="shrink-0 h-full border-l border-border bg-surface overflow-hidden"
        >
          <motion.div
            variants={contentVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="w-[320px] h-full flex flex-col overflow-y-auto overflow-x-hidden no-scrollbar"
          >
            {/* ── Header ───────────────────────────────────────────────────── */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-border/60 shrink-0">
              <div className="flex items-center gap-2">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#00D4FF" strokeWidth="2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                <h2 className="text-sm font-semibold text-text tracking-wide">
                  Privacy Dashboard
                </h2>
              </div>
              <button
                onClick={onClose}
                className="w-6 h-6 rounded flex items-center justify-center text-text-muted hover:text-text hover:bg-surface-light transition-colors"
                title="Close (Ctrl+Shift+P)"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            {/* ── Content ──────────────────────────────────────────────────── */}
            <div className="flex-1 px-4 py-4 flex flex-col gap-5">
              <AnonymityScoreSection score={data.anonymityScore} />
              <Divider />
              <CurrentRouteSection route={data.route} />
              <Divider />
              <IdentitySection identity={data.identity} />
              <Divider />
              <WarningsSection warnings={data.warnings} onDismiss={onDismissWarning} />
              <Divider />
              <FingerprintSection items={data.fingerprint} />
            </div>

            {/* ── Footer ─────────────────────────────────────────────────────── */}
            <div className="shrink-0 p-4 border-t border-border/40 flex flex-col gap-3">
              <button 
                onClick={onExportReport}
                className="flex items-center justify-center gap-2 w-full px-4 py-2 bg-surface-light hover:bg-surface-light/80 border border-border rounded-lg text-xs font-bold text-accent transition-all uppercase tracking-widest"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Export Privacy Audit
              </button>
              <div className="flex items-center justify-center">
                <span className="text-2xs text-text-muted">
                  <kbd className="px-1 py-0.5 rounded bg-surface-light text-text-secondary text-2xs font-mono">Ctrl</kbd>
                  {' + '}
                  <kbd className="px-1 py-0.5 rounded bg-surface-light text-text-secondary text-2xs font-mono">Shift</kbd>
                  {' + '}
                  <kbd className="px-1 py-0.5 rounded bg-surface-light text-text-secondary text-2xs font-mono">P</kbd>
                  <span className="ml-1.5 text-text-muted">to toggle</span>
                </span>
              </div>
            </div>
          </motion.div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

// ── Section Divider ───────────────────────────────────────────────────────────
function Divider() {
  return <div className="h-px bg-border/50" />;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 1. ANONYMITY SCORE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function AnonymityScoreSection({ score }: { score: number }) {
  const { color, bg, label } = useScoreTheme(score);
  const circumference = 2 * Math.PI * 42; // radius = 42
  const offset = circumference - (score / 100) * circumference;

  return (
    <div className="flex flex-col items-center gap-3">
      <SectionLabel label="Anonymity Score" />

      {/* Circular progress ring */}
      <div className="relative w-[120px] h-[120px]">
        <svg width="120" height="120" viewBox="0 0 96 96" className="-rotate-90">
          {/* Background ring */}
          <circle
            cx="48" cy="48" r="42"
            fill="none"
            stroke="#1E2330"
            strokeWidth="6"
          />
          {/* Progress ring */}
          <motion.circle
            cx="48" cy="48" r="42"
            fill="none"
            stroke={color}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 1, ease: 'easeOut', delay: 0.3 }}
            style={{
              filter: `drop-shadow(0 0 6px ${color}60)`,
            }}
          />
        </svg>

        {/* Center number */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <motion.span
            className="text-3xl font-bold tabular-nums"
            style={{ color }}
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.4, duration: 0.3, type: 'spring' }}
          >
            {score}
          </motion.span>
          <span className="text-2xs text-text-muted font-medium uppercase tracking-wider mt-0.5">
            / 100
          </span>
        </div>
      </div>

      {/* Level badge */}
      <div
        className="px-3 py-1 rounded-full text-2xs font-bold uppercase tracking-wider"
        style={{ backgroundColor: bg, color, border: `1px solid ${color}30` }}
      >
        {label} anonymity
      </div>
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 2. CURRENT ROUTE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function CurrentRouteSection({ route }: { route: PrivacyDashboardData['route'] }) {
  const protocolColors: Record<RouteType, string> = {
    TOR: '#A78BFA',
    VPN: '#00D4FF',
    DIRECT: '#FFB800',
  };

  const protocolColor = protocolColors[route.protocol];

  return (
    <div className="flex flex-col gap-2.5">
      <SectionLabel label="Current Route" />

      <div className="flex flex-col gap-2">
        {/* Protocol */}
        <InfoRow
          label="Protocol"
          value={
            <span
              className="text-xs font-bold tracking-wider"
              style={{ color: protocolColor }}
            >
              {route.protocol}
            </span>
          }
        />

        {/* Exit Country */}
        <InfoRow
          label="Exit Node"
          value={
            <span className="text-xs text-text flex items-center gap-1.5">
              <span className="text-sm">{route.exitCountryFlag}</span>
              {route.exitCountry}
            </span>
          }
        />

        {/* Latency */}
        <InfoRow
          label="Latency"
          value={
            <span className={`text-xs font-medium tabular-nums ${
              route.latencyMs < 100 ? 'text-success' : route.latencyMs < 300 ? 'text-warning' : 'text-danger'
            }`}>
              {route.latencyMs} ms
            </span>
          }
        />

        {/* DNS Provider */}
        <InfoRow
          label="DNS"
          value={
            <span className="text-xs font-medium text-accent truncate max-w-[140px] block">
              DoH: {route.dohProvider}
            </span>
          }
        />
      </div>
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 3. IDENTITY
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function IdentitySection({ identity }: { identity: PrivacyDashboardData['identity'] }) {
  return (
    <div className="flex flex-col gap-2.5">
      <SectionLabel label="Current Identity" />

      <div className="flex flex-col gap-2">
        {/* Identity name */}
        <InfoRow
          label="Name"
          value={
            <div className="flex items-center gap-1.5">
              <span className="text-sm">👻</span>
              <span className="text-xs text-text font-medium">{identity.name}</span>
            </div>
          }
        />

        {/* Disposable email */}
        <InfoRow
          label="Email"
          value={
            <span className="text-xs text-accent font-mono truncate max-w-[160px] block">
              {identity.email}
            </span>
          }
        />

        {/* Age */}
        <InfoRow
          label="Age"
          value={
            <span className={`text-xs font-medium tabular-nums ${
              identity.ageMinutes < 30 ? 'text-success' : identity.ageMinutes < 60 ? 'text-warning' : 'text-danger'
            }`}>
              {identity.ageMinutes} min
              {identity.ageMinutes < 30 && (
                <span className="text-text-muted ml-1 text-2xs">· Fresh</span>
              )}
            </span>
          }
        />
      </div>
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 4. WARNINGS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function WarningsSection({ warnings, onDismiss }: { warnings: PrivacyWarning[], onDismiss: (id: string) => void }) {
  const criticalCount = warnings.filter((w) => w.severity === 'critical').length;
  const mediumCount = warnings.filter((w) => w.severity === 'medium').length;

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between">
        <SectionLabel label="Warnings" />
        {warnings.length > 0 && (
          <span className="text-2xs text-text-muted tabular-nums">
            {criticalCount > 0 && <span className="text-danger">{criticalCount} critical</span>}
            {criticalCount > 0 && mediumCount > 0 && ' · '}
            {mediumCount > 0 && <span className="text-warning">{mediumCount} medium</span>}
          </span>
        )}
      </div>

      {warnings.length === 0 ? (
        <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-success-dim border border-success/10">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#00FF9F" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          <span className="text-xs text-success font-medium">No active warnings</span>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          {warnings.map((w) => (
            <WarningItem key={w.id} warning={w} onDismiss={onDismiss} />
          ))}
        </div>
      )}
    </div>
  );
}

function WarningItem({ warning, onDismiss }: { warning: PrivacyWarning, onDismiss: (id: string) => void }) {
  const isCritical = warning.severity === 'critical';

  return (
    <div
      className={`flex items-start gap-2.5 px-3 py-2 rounded-lg border transition-colors ${
        isCritical
          ? 'bg-danger-dim border-danger/15 hover:border-danger/25'
          : 'bg-warning-dim border-warning/15 hover:border-warning/25'
      }`}
    >
      <span className="shrink-0 mt-0.5 text-sm leading-none">
        {isCritical ? '🔴' : '⚠️'}
      </span>
      <div className="flex flex-col gap-0.5 min-w-0 flex-1">
        <span className={`text-xs font-medium ${isCritical ? 'text-danger' : 'text-warning'}`}>
          {warning.message}
        </span>
        {warning.detail && (
          <span className="text-2xs text-text-muted leading-relaxed">
            {warning.detail}
          </span>
        )}
      </div>
      <button
        onClick={() => onDismiss(warning.id)}
        className="shrink-0 p-1 rounded hover:bg-black/10 text-text-muted hover:text-text transition-colors"
      >
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
          <path d="M18 6L6 18M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 5. FINGERPRINT STATUS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function FingerprintSection({ items }: { items: FingerprintItem[] }) {
  const spoofedCount = items.filter((i) => i.spoofed).length;

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between">
        <SectionLabel label="Fingerprint Status" />
        <span className={`text-2xs font-medium tabular-nums ${
          spoofedCount === items.length ? 'text-success' : 'text-warning'
        }`}>
          {spoofedCount}/{items.length} spoofed
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {items.map((item) => (
          <FingerprintItemCard key={item.key} item={item} />
        ))}
      </div>
    </div>
  );
}

function FingerprintItemCard({ item }: { item: FingerprintItem }) {
  return (
    <div
      className={`flex items-center gap-2 px-3 py-2 rounded-lg border transition-colors ${
        item.spoofed
          ? 'bg-success-dim border-success/10'
          : 'bg-danger-dim border-danger/10'
      }`}
    >
      {item.spoofed ? (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#00FF9F" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      ) : (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#FF3B3B" strokeWidth="3" strokeLinecap="round">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      )}
      <span className={`text-xs font-medium ${item.spoofed ? 'text-success' : 'text-danger'}`}>
        {item.name}
      </span>
    </div>
  );
}

// ── Shared small components ───────────────────────────────────────────────────
function SectionLabel({ label }: { label: string }) {
  return (
    <h3 className="text-2xs font-semibold text-text-muted uppercase tracking-[0.1em]">
      {label}
    </h3>
  );
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between px-3 py-1.5 rounded-md bg-surface-light/50">
      <span className="text-2xs text-text-muted uppercase tracking-wider shrink-0">{label}</span>
      <div className="ml-3">{value}</div>
    </div>
  );
}

// ── Score theme hook ──────────────────────────────────────────────────────────
function useScoreTheme(score: number) {
  return useMemo(() => {
    if (score >= 80) return { color: '#00FF9F', bg: 'rgba(0, 255, 159, 0.1)', label: 'High' };
    if (score >= 50) return { color: '#FFB800', bg: 'rgba(255, 184, 0, 0.1)', label: 'Medium' };
    return { color: '#FF3B3B', bg: 'rgba(255, 59, 59, 0.1)', label: 'Low' };
  }, [score]);
}
