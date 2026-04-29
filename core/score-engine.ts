/**
 * core/score-engine.ts
 *
 * Pure anonymity score calculation engine.
 * Framework-agnostic — no React, no Zustand, no DOM.
 * Can run in the main process, renderer, or a utility process.
 *
 * Score range: 0 – 100
 *
 * ┌─────────────────────────────────────────────────────┐
 * │ Factor                          │ Points            │
 * ├─────────────────────────────────┼───────────────────┤
 * │ Routing: Tor                    │ +30               │
 * │ Routing: VPN                    │ +20               │
 * │ Routing: Direct                 │  +0               │
 * │ Fingerprint spoofing active     │ +25               │
 * │ Behavior masking active         │ +15               │
 * │ Traffic obfuscation active      │ +10               │
 * │ Zero persistence mode active    │ +10               │
 * │ Warnings present                │ -5 each (max -30) │
 * │ User logged into any site       │ -20               │
 * └─────────────────────────────────┴───────────────────┘
 * Maximum theoretical score: 30 + 25 + 15 + 10 + 10 = 90
 * (100 would require bonus from zero warnings + not logged in)
 * We normalize to 0-100 so 90 raw → maps to a high score.
 *
 * The engine returns both the final clamped score AND a full
 * breakdown so the UI can show per-factor contribution.
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export type RouteType = 'TOR' | 'VPN' | 'DIRECT';

/** Inputs to the score engine — represents the current privacy state. */
export interface PrivacyFactors {
  routing: RouteType;
  fingerprintSpoofing: boolean;
  behaviorMasking: boolean;
  trafficObfuscation: boolean;
  zeroPersistence: boolean;
  warningCount: number;
  loggedIntoSite: boolean;
}

/** A single line in the score breakdown. */
export interface ScoreBreakdownItem {
  factor: string;
  key: string;
  points: number;
  maxPoints: number;
  active: boolean;
  description: string;
}

/** Full result from the score engine. */
export interface ScoreResult {
  /** Final clamped score 0-100. */
  score: number;
  /** Raw sum before clamping. */
  rawScore: number;
  /** Per-factor breakdown. */
  breakdown: ScoreBreakdownItem[];
  /** Human-readable level. */
  level: 'high' | 'medium' | 'low';
  /** Color for UI rendering. */
  color: string;
}

// ─── Weight Configuration ─────────────────────────────────────────────────────

const ROUTING_POINTS: Record<RouteType, number> = {
  TOR: 30,
  VPN: 20,
  DIRECT: 0,
};

const FINGERPRINT_SPOOFING_POINTS = 25;
const BEHAVIOR_MASKING_POINTS = 15;
const TRAFFIC_OBFUSCATION_POINTS = 10;
const ZERO_PERSISTENCE_POINTS = 10;
const WARNING_PENALTY_EACH = -5;
const WARNING_PENALTY_MAX = -30;
const LOGGED_IN_PENALTY = -20;

/** Maximum theoretically achievable raw score (all positives, no negatives). */
const MAX_RAW_SCORE =
  ROUTING_POINTS.TOR +
  FINGERPRINT_SPOOFING_POINTS +
  BEHAVIOR_MASKING_POINTS +
  TRAFFIC_OBFUSCATION_POINTS +
  ZERO_PERSISTENCE_POINTS;

// ─── Engine ───────────────────────────────────────────────────────────────────

/**
 * Calculate the anonymity score from current privacy factors.
 *
 * The raw score is the sum of all factor contributions, clamped to [0, 100].
 * We also normalize: a perfect raw score of 90 maps to 100.
 */
export function calculateAnonymityScore(factors: PrivacyFactors): ScoreResult {
  const breakdown: ScoreBreakdownItem[] = [];

  // 1. Routing
  const routingPoints = ROUTING_POINTS[factors.routing];
  breakdown.push({
    factor: 'Routing',
    key: 'routing',
    points: routingPoints,
    maxPoints: ROUTING_POINTS.TOR,
    active: routingPoints > 0,
    description: `${factors.routing} routing (+${routingPoints}pts)`,
  });

  // 2. Fingerprint spoofing
  const fpPoints = factors.fingerprintSpoofing ? FINGERPRINT_SPOOFING_POINTS : 0;
  breakdown.push({
    factor: 'Fingerprint Spoofing',
    key: 'fingerprintSpoofing',
    points: fpPoints,
    maxPoints: FINGERPRINT_SPOOFING_POINTS,
    active: factors.fingerprintSpoofing,
    description: factors.fingerprintSpoofing
      ? `Active (+${FINGERPRINT_SPOOFING_POINTS}pts)`
      : 'Inactive (0pts)',
  });

  // 3. Behavior masking
  const bmPoints = factors.behaviorMasking ? BEHAVIOR_MASKING_POINTS : 0;
  breakdown.push({
    factor: 'Behavior Masking',
    key: 'behaviorMasking',
    points: bmPoints,
    maxPoints: BEHAVIOR_MASKING_POINTS,
    active: factors.behaviorMasking,
    description: factors.behaviorMasking
      ? `Active (+${BEHAVIOR_MASKING_POINTS}pts)`
      : 'Inactive (0pts)',
  });

  // 4. Traffic obfuscation
  const toPoints = factors.trafficObfuscation ? TRAFFIC_OBFUSCATION_POINTS : 0;
  breakdown.push({
    factor: 'Traffic Obfuscation',
    key: 'trafficObfuscation',
    points: toPoints,
    maxPoints: TRAFFIC_OBFUSCATION_POINTS,
    active: factors.trafficObfuscation,
    description: factors.trafficObfuscation
      ? `Active (+${TRAFFIC_OBFUSCATION_POINTS}pts)`
      : 'Inactive (0pts)',
  });

  // 5. Zero persistence
  const zpPoints = factors.zeroPersistence ? ZERO_PERSISTENCE_POINTS : 0;
  breakdown.push({
    factor: 'Zero Persistence',
    key: 'zeroPersistence',
    points: zpPoints,
    maxPoints: ZERO_PERSISTENCE_POINTS,
    active: factors.zeroPersistence,
    description: factors.zeroPersistence
      ? `Active (+${ZERO_PERSISTENCE_POINTS}pts)`
      : 'Inactive (0pts)',
  });

  // 6. Warnings penalty
  const warningPenalty = Math.max(
    WARNING_PENALTY_MAX,
    factors.warningCount * WARNING_PENALTY_EACH,
  );
  breakdown.push({
    factor: 'Warnings',
    key: 'warnings',
    points: warningPenalty,
    maxPoints: 0, // 0 is the best (no warnings)
    active: factors.warningCount > 0,
    description:
      factors.warningCount === 0
        ? 'None (0pts)'
        : `${factors.warningCount} warning${factors.warningCount > 1 ? 's' : ''} (${warningPenalty}pts)`,
  });

  // 7. Logged-in penalty
  const loginPenalty = factors.loggedIntoSite ? LOGGED_IN_PENALTY : 0;
  breakdown.push({
    factor: 'Site Login',
    key: 'loggedIntoSite',
    points: loginPenalty,
    maxPoints: 0,
    active: factors.loggedIntoSite,
    description: factors.loggedIntoSite
      ? `Logged in (${LOGGED_IN_PENALTY}pts)`
      : 'Not logged in (0pts)',
  });

  // ── Sum & normalize ───────────────────────────────────────────────────────
  const rawScore = breakdown.reduce((sum, item) => sum + item.points, 0);

  // Normalize raw score to 0-100 scale.
  // MAX_RAW_SCORE (90) → 100, 0 → 0, negatives → clamp to 0
  const normalized = Math.round((rawScore / MAX_RAW_SCORE) * 100);
  const score = clamp(normalized, 0, 100);

  // Level & color
  let level: ScoreResult['level'];
  let color: string;
  if (score >= 80) {
    level = 'high';
    color = '#00FF9F';
  } else if (score >= 50) {
    level = 'medium';
    color = '#FFB800';
  } else {
    level = 'low';
    color = '#FF3B3B';
  }

  return { score, rawScore, breakdown, level, color };
}

// ─── Default factors ──────────────────────────────────────────────────────────

/** Sensible defaults for a fresh identity tab. */
export function getDefaultFactors(): PrivacyFactors {
  return {
    routing: 'TOR',
    fingerprintSpoofing: true,
    behaviorMasking: true,
    trafficObfuscation: true,
    zeroPersistence: true,
    warningCount: 1, // Typically at least one warning (e.g., WebRTC)
    loggedIntoSite: false,
  };
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Get the weight configuration for external display.
 * Useful for the dashboard to show "what would change if…" scenarios.
 */
export const SCORE_WEIGHTS = {
  routing: { TOR: ROUTING_POINTS.TOR, VPN: ROUTING_POINTS.VPN, DIRECT: ROUTING_POINTS.DIRECT },
  fingerprintSpoofing: FINGERPRINT_SPOOFING_POINTS,
  behaviorMasking: BEHAVIOR_MASKING_POINTS,
  trafficObfuscation: TRAFFIC_OBFUSCATION_POINTS,
  zeroPersistence: ZERO_PERSISTENCE_POINTS,
  warningPenalty: WARNING_PENALTY_EACH,
  warningPenaltyMax: WARNING_PENALTY_MAX,
  loggedInPenalty: LOGGED_IN_PENALTY,
  maxRawScore: MAX_RAW_SCORE,
} as const;
