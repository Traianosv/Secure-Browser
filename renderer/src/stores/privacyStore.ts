import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import {
  calculateAnonymityScore,
  getDefaultFactors,
  type PrivacyFactors,
  type ScoreResult,
  type RouteType,
} from '@core/score-engine';
import type { VpnConfig } from '@core/routing/router';

// ─── Store Shape ──────────────────────────────────────────────────────────────

export interface PrivacyWarning {
  type: 'LOGIN' | 'PII' | 'BLOCK' | 'HTTP';
  message: string;
  timestamp: number;
}

export interface PrivacyState extends PrivacyFactors {
  scoreResult: ScoreResult;
  warningHistory: PrivacyWarning[];
  blockedTrackerCount: number;
  maskingSettings: {
    mouseJitter: boolean;
    typingDelay: boolean;
    scrollJitter: boolean;
    timingNoise: boolean;
    webrtcProtection: boolean;
  };
  vpnConfig: VpnConfig | null;

  setRouting: (routing: RouteType, vpnConfig?: VpnConfig) => void;
  setFingerprintSpoofing: (active: boolean) => void;
  setBehaviorMasking: (active: boolean) => void;
  setTrafficObfuscation: (active: boolean) => void;
  setZeroPersistence: (active: boolean) => void;
  setWarningCount: (count: number) => void;
  addWarning: (warning: PrivacyWarning) => void;
  clearWarningHistory: () => void;
  setLoggedIntoSite: (loggedIn: boolean) => void;
  setBlockedTrackerCount: (count: number) => void;
  setMaskingSetting: (key: keyof PrivacyState['maskingSettings'], value: boolean) => void;

  dohProvider: string;
  setDohProvider: (name: string) => void;

  toggleFingerprintSpoofing: () => void;
  toggleBehaviorMasking: () => void;
  toggleTrafficObfuscation: () => void;
  toggleZeroPersistence: () => void;

  resetToDefaults: () => void;
  updateFactors: (partial: Partial<PrivacyFactors>) => void;
  initFromBackend: () => Promise<void>;
}

// ─── Helper: recalculate score from current state ─────────────────────────────

function recalculate(state: PrivacyFactors): ScoreResult {
  return calculateAnonymityScore({
    routing: state.routing,
    fingerprintSpoofing: state.fingerprintSpoofing,
    behaviorMasking: state.behaviorMasking,
    trafficObfuscation: state.trafficObfuscation,
    zeroPersistence: state.zeroPersistence,
    warningCount: state.warningCount,
    loggedIntoSite: state.loggedIntoSite,
  });
}

// ─── Initial State ────────────────────────────────────────────────────────────

const defaults = getDefaultFactors();
const initialScore = calculateAnonymityScore(defaults);

// ─── Store ────────────────────────────────────────────────────────────────────

export const usePrivacyStore = create<PrivacyState>()(
  subscribeWithSelector((set) => ({
    // ── Initial factor values ────────────────────────────────────────────
    ...defaults,
    scoreResult: initialScore,
    dohProvider: 'Cloudflare',
    warningHistory: [],
    blockedTrackerCount: 0,
    vpnConfig: null,
    maskingSettings: {
      mouseJitter: true,
      typingDelay: true,
      scrollJitter: true,
      timingNoise: true,
      webrtcProtection: true,
    },

    // ── Setters (each recalculates score) ────────────────────────────────

    setDohProvider: (name) => set({ dohProvider: name }),

    setRouting: (routing, vpnConfig) =>
      set((s) => {
        const next = { ...s, routing, vpnConfig: vpnConfig || s.vpnConfig };
        return { routing, vpnConfig: vpnConfig || s.vpnConfig, scoreResult: recalculate(next) };
      }),

    setFingerprintSpoofing: (active) =>
      set((s) => {
        const next = { ...s, fingerprintSpoofing: active };
        return { fingerprintSpoofing: active, scoreResult: recalculate(next) };
      }),

    setBehaviorMasking: (active) =>
      set((s) => {
        const next = { ...s, behaviorMasking: active };
        return { behaviorMasking: active, scoreResult: recalculate(next) };
      }),

    setTrafficObfuscation: (active) =>
      set((s) => {
        const next = { ...s, trafficObfuscation: active };
        return { trafficObfuscation: active, scoreResult: recalculate(next) };
      }),

    setZeroPersistence: (active) =>
      set((s) => {
        const next = { ...s, zeroPersistence: active };
        return { zeroPersistence: active, scoreResult: recalculate(next) };
      }),

    setWarningCount: (count) =>
      set((s) => {
        const clamped = Math.max(0, count);
        const next = { ...s, warningCount: clamped };
        return { warningCount: clamped, scoreResult: recalculate(next) };
      }),

    addWarning: (warning) =>
      set((s) => {
        const count = s.warningCount + 1;
        const history = [...s.warningHistory, warning];
        const next = { ...s, warningCount: count };
        return { warningCount: count, warningHistory: history, scoreResult: recalculate(next) };
      }),

    clearWarningHistory: () =>
      set((s) => {
        const next = { ...s, warningCount: 0 };
        return { warningCount: 0, warningHistory: [], scoreResult: recalculate(next) };
      }),

    setBlockedTrackerCount: (count) => set({ blockedTrackerCount: count }),

    setMaskingSetting: (key, value) => set(s => ({
      maskingSettings: { ...s.maskingSettings, [key]: value }
    })),

    setLoggedIntoSite: (loggedIn) =>
      set((s) => {
        const next = { ...s, loggedIntoSite: loggedIn };
        return { loggedIntoSite: loggedIn, scoreResult: recalculate(next) };
      }),

    // ── Toggle helpers ───────────────────────────────────────────────────

    toggleFingerprintSpoofing: () =>
      set((s) => {
        const active = !s.fingerprintSpoofing;
        const next = { ...s, fingerprintSpoofing: active };
        return { fingerprintSpoofing: active, scoreResult: recalculate(next) };
      }),

    toggleBehaviorMasking: () =>
      set((s) => {
        const active = !s.behaviorMasking;
        const next = { ...s, behaviorMasking: active };
        return { behaviorMasking: active, scoreResult: recalculate(next) };
      }),

    toggleTrafficObfuscation: () =>
      set((s) => {
        const active = !s.trafficObfuscation;
        const next = { ...s, trafficObfuscation: active };
        return { trafficObfuscation: active, scoreResult: recalculate(next) };
      }),

    toggleZeroPersistence: () =>
      set((s) => {
        const active = !s.zeroPersistence;
        const next = { ...s, zeroPersistence: active };
        return { zeroPersistence: active, scoreResult: recalculate(next) };
      }),

    // ── Bulk & reset ─────────────────────────────────────────────────────

    resetToDefaults: () => {
      const d = getDefaultFactors();
      set({ ...d, vpnConfig: null, scoreResult: calculateAnonymityScore(d) });
    },

    updateFactors: (partial) =>
      set((s) => {
        const next = { ...s, ...partial };
        return { ...partial, scoreResult: recalculate(next) };
      }),

    initFromBackend: async () => {
      try {
        const settings = await window.electronAPI?.settings.getAll();
        if (settings) {
          set((s) => {
            const next = { 
              ...s, 
              routing: settings.routingMode as RouteType,
              maskingSettings: settings.maskingSettings || s.maskingSettings,
              vpnConfig: settings.vpnConfig || null
            };
            return {
              dohProvider: settings.dohProvider,
              routing: settings.routingMode as RouteType,
              maskingSettings: settings.maskingSettings || s.maskingSettings,
              vpnConfig: settings.vpnConfig || null,
              scoreResult: recalculate(next)
            };
          });
        }
      } catch (err) {
        console.error('Failed to init from backend store:', err);
      }
    }
  })),
);
