/**
 * core/identity/identity-engine.ts
 *
 * Generates and manages Zero-Persistence Ephemeral Identities.
 * Used primarily by the Renderer process to instantiate identities for tabs.
 */

import { getRandomProfile, FingerprintProfile } from '../fingerprint/fingerprint-engine';

export interface IdentityInfo {
  id: string; // Unique ID for this identity instance
  name: string; // Generated name e.g. "Phantom #23"
  email: string; // Disposable email
  ageMinutes: number; // For UI (calculated via createdAt)
  createdAt: number; // Timestamp
  partition: string; // Ephemeral Electron partition (e.g. "tab-uuid-1234")
  fingerprint: FingerprintProfile;
}

const GHOST_NAMES = ['Ghost', 'Phantom', 'Specter', 'Shadow', 'Wraith', 'Spirit', 'Mirage', 'Echo'];

/**
 * Generates a completely new identity for a browser tab.
 * @param tabId - Unique identifier of the tab to bind this partition to
 */
export function generateIdentity(tabId: string): IdentityInfo {
  // Deterministic or random ID for the identity itself
  const identityId = `id-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

  // Random Alias
  const prefix = GHOST_NAMES[Math.floor(Math.random() * GHOST_NAMES.length)];
  const number = Math.floor(Math.random() * 100) + 1;
  const name = `${prefix} #${number}`;

  // Random Email (8 alphanumeric chars)
  const charset = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let emailPrefix = '';
  for (let i = 0; i < 8; i++) {
    emailPrefix += charset.charAt(Math.floor(Math.random() * charset.length));
  }
  const email = `${emailPrefix}@aegismail.temp`;

  // Random Fingerprint Profile
  const fingerprint = getRandomProfile();

  // Non-persistent partition starts without 'persist:'
  const partition = `session-${tabId}-${Date.now()}`;

  return {
    id: identityId,
    name,
    email,
    ageMinutes: 0,
    createdAt: Date.now(),
    partition,
    fingerprint,
  };
}

/**
 * Helper to calculate current age in minutes.
 */
export function calculateAgeMinutes(createdAt: number): number {
  return Math.floor((Date.now() - createdAt) / 60000);
}
