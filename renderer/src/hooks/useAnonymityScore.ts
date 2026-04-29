import { useMemo } from 'react';
import { usePrivacyStore } from '../stores/privacyStore';
import type { ScoreResult, ScoreBreakdownItem } from '@core/score-engine';

// ─── Selectors (stable references for Zustand) ───────────────────────────────

const selectScoreResult = (s: { scoreResult: ScoreResult }) => s.scoreResult;
const selectRouting = (s: { routing: string }) => s.routing;
const selectFingerprintSpoofing = (s: { fingerprintSpoofing: boolean }) => s.fingerprintSpoofing;
const selectBehaviorMasking = (s: { behaviorMasking: boolean }) => s.behaviorMasking;
const selectTrafficObfuscation = (s: { trafficObfuscation: boolean }) => s.trafficObfuscation;
const selectZeroPersistence = (s: { zeroPersistence: boolean }) => s.zeroPersistence;
const selectWarningCount = (s: { warningCount: number }) => s.warningCount;
const selectLoggedIntoSite = (s: { loggedIntoSite: boolean }) => s.loggedIntoSite;

// ─── Hook Return Type ─────────────────────────────────────────────────────────

export interface UseAnonymityScoreReturn {
  /** Final clamped score 0-100. */
  score: number;
  /** Raw sum before normalization. */
  rawScore: number;
  /** Per-factor breakdown for display. */
  breakdown: ScoreBreakdownItem[];
  /** 'high' | 'medium' | 'low' */
  level: 'high' | 'medium' | 'low';
  /** UI color for the score (#00FF9F, #FFB800, or #FF3B3B). */
  color: string;
  /** All current factor values (read-only snapshot). */
  factors: {
    routing: string;
    fingerprintSpoofing: boolean;
    behaviorMasking: boolean;
    trafficObfuscation: boolean;
    zeroPersistence: boolean;
    warningCount: number;
    loggedIntoSite: boolean;
  };
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

/**
 * React hook that returns the current anonymity score and updates
 * reactively when ANY privacy factor changes in the Zustand store.
 *
 * Usage:
 * ```tsx
 * const { score, breakdown, level, color } = useAnonymityScore();
 * ```
 *
 * The score is computed by /core/score-engine.ts and cached in the
 * Zustand store. This hook simply reads the cached result — no
 * redundant re-computation on each render.
 */
export function useAnonymityScore(): UseAnonymityScoreReturn {
  // Read individual factors for the `factors` snapshot
  const routing = usePrivacyStore(selectRouting);
  const fingerprintSpoofing = usePrivacyStore(selectFingerprintSpoofing);
  const behaviorMasking = usePrivacyStore(selectBehaviorMasking);
  const trafficObfuscation = usePrivacyStore(selectTrafficObfuscation);
  const zeroPersistence = usePrivacyStore(selectZeroPersistence);
  const warningCount = usePrivacyStore(selectWarningCount);
  const loggedIntoSite = usePrivacyStore(selectLoggedIntoSite);

  // Read the pre-computed score result
  const scoreResult = usePrivacyStore(selectScoreResult);

  // Memoize the factors snapshot so consumers get a stable reference
  const factors = useMemo(
    () => ({
      routing,
      fingerprintSpoofing,
      behaviorMasking,
      trafficObfuscation,
      zeroPersistence,
      warningCount,
      loggedIntoSite,
    }),
    [routing, fingerprintSpoofing, behaviorMasking, trafficObfuscation, zeroPersistence, warningCount, loggedIntoSite],
  );

  return {
    score: scoreResult.score,
    rawScore: scoreResult.rawScore,
    breakdown: scoreResult.breakdown,
    level: scoreResult.level,
    color: scoreResult.color,
    factors,
  };
}
