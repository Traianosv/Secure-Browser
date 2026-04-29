import { IdentityInfo } from '@core/identity/identity-engine';

// ─── Route Types ──────────────────────────────────────────────────────────────
export type RouteType = 'TOR' | 'VPN' | 'DIRECT';

// ─── Tab ──────────────────────────────────────────────────────────────────────
export interface Tab {
  id: string;
  title: string;
  url: string;
  color: string;
  isLoading: boolean;
  isSecure: boolean;
  anonymityScore: number;
  routeType: RouteType;
  identity?: IdentityInfo;
  warnings: PrivacyWarning[];
  httpsErrorUrl?: string;
  isBlocked?: boolean;
  favicon?: string;
}

// ─── Browser View imperative handle ───────────────────────────────────────────
export interface BrowserViewHandle {
  goBack: () => void;
  goForward: () => void;
  reload: () => void;
  stop: () => void;
  loadURL: (url: string) => void;
}

// ─── Privacy Dashboard types ──────────────────────────────────────────────────
export type WarningSeverity = 'medium' | 'critical';

export interface PrivacyWarning {
  id: string;
  severity: WarningSeverity;
  message: string;
  detail?: string;
}

export interface FingerprintItem {
  name: string;
  key: string;
  spoofed: boolean;
}

// Re-export from core for convenience
export { type IdentityInfo } from '@core/identity/identity-engine';

export interface RouteInfo {
  protocol: RouteType;
  exitCountry: string;
  exitCountryFlag: string;
  latencyMs: number;
  dohProvider: string;
}

export interface PrivacyDashboardData {
  anonymityScore: number;
  route: RouteInfo;
  identity: import('@core/identity/identity-engine').IdentityInfo;
  warnings: PrivacyWarning[];
  fingerprint: FingerprintItem[];
  /** Per-factor breakdown from the score engine (optional for backwards compat). */
  scoreBreakdown?: import('@core/score-engine').ScoreBreakdownItem[];
  /** 'high' | 'medium' | 'low' */
  scoreLevel?: string;
  /** UI color for the score. */
  scoreColor?: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────
export const TAB_COLORS = [
  '#00D4FF', // cyan accent
  '#00FF9F', // neon green
  '#FF6B6B', // coral
  '#A78BFA', // violet
  '#FFB800', // amber
  '#F472B6', // pink
  '#34D399', // emerald
  '#FB923C', // orange
  '#38BDF8', // sky
  '#C084FC', // purple
  '#FBBF24', // yellow
  '#6EE7B7', // teal
];

export const NEW_TAB_URL = `data:text/html;charset=utf-8,${encodeURIComponent('<!DOCTYPE html><html style="background:#0D0F14;height:100%;margin:0"><body style="height:100%;display:flex;align-items:center;justify-content:center;font-family:Inter,system-ui,sans-serif"><div style="text-align:center"><div style="width:64px;height:64px;border-radius:16px;background:linear-gradient(135deg,rgba(0,212,255,0.15),rgba(0,255,159,0.08));display:flex;align-items:center;justify-content:center;margin:0 auto 24px"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="rgba(0,212,255,0.5)" stroke-width="1.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg></div><p style="color:rgba(232,234,237,0.2);font-size:14px;font-weight:500;letter-spacing:0.05em;margin:0">New Identity Tab</p></div></body></html>')}`;

// ─── Mock Privacy Data ────────────────────────────────────────────────────────
export function getMockPrivacyData(tab?: Tab): PrivacyDashboardData {
  const routeConfigs: Record<RouteType, Omit<RouteInfo, 'protocol'>> = {
    TOR: { exitCountry: 'Switzerland', exitCountryFlag: '🇨🇭', latencyMs: 340, dohProvider: 'Cloudflare' },
    VPN: { exitCountry: 'Netherlands', exitCountryFlag: '🇳🇱', latencyMs: 45, dohProvider: 'Cloudflare' },
    DIRECT: { exitCountry: 'Local', exitCountryFlag: '📍', latencyMs: 8, dohProvider: 'Cloudflare' },
  };

  const routeType = tab?.routeType ?? 'TOR';

  return {
    anonymityScore: tab?.anonymityScore ?? 85,
    route: {
      protocol: routeType,
      ...routeConfigs[routeType],
    },
    identity: tab?.identity ?? {
      id: 'mock-1',
      name: 'Ghost #7',
      email: 'anon_7x9k@aegismail.temp',
      ageMinutes: 14,
      createdAt: Date.now() - 14 * 60000,
      partition: 'mock',
      fingerprint: {
        id: 'mock',
        name: 'Mock Chrome',
        userAgent: 'Mock',
        platform: 'Mock OS',
        languages: ['en'],
        hardwareConcurrency: 4,
        deviceMemory: 8,
        screen: { width: 1920, height: 1080, colorDepth: 24 },
        webgl: { vendor: 'Mock GPU', renderer: 'Mock Renderer' },
        timezone: 'UTC',
        oscpu: 'Mock'
      }
    },
    warnings: [],
    fingerprint: [
      { name: 'Canvas', key: 'canvas', spoofed: true },
      { name: 'WebGL', key: 'webgl', spoofed: true },
      { name: 'Fonts', key: 'fonts', spoofed: true },
      { name: 'Navigator', key: 'navigator', spoofed: true },
    ],
  };
}
