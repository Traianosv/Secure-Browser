/**
 * core/email/disposable-email.ts
 *
 * Ephemeral disposable email service powered by the mail.tm API.
 * Creates temporary inboxes, fetches messages, and discards
 * everything when the browser session ends.
 *
 * API docs: https://docs.mail.tm
 * No API key required. Rate limit: 8 QPS per IP.
 */

import { EventEmitter } from 'events';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface MailAccount {
  id: string;
  address: string;
  password: string;
  token: string;
  createdAt: number;
}

export interface MailMessage {
  id: string;
  from: { address: string; name: string };
  to: { address: string; name: string }[];
  subject: string;
  intro: string;      // Short preview text
  text: string;       // Plain text body
  html: string[];     // HTML body parts
  hasAttachments: boolean;
  size: number;
  seen: boolean;
  createdAt: string;
}

export interface MailDomain {
  id: string;
  domain: string;
  isActive: boolean;
  isPrivate: boolean;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const API_BASE = 'https://api.mail.tm';
const POLL_INTERVAL_MS = 15_000; // Check for new messages every 15s

// ─── Random Name Generator ───────────────────────────────────────────────────

const ADJECTIVES = [
  'silent', 'shadow', 'ghost', 'phantom', 'cyber', 'stealth',
  'dark', 'hidden', 'secret', 'anon', 'void', 'null', 'zero',
  'crypto', 'nebula', 'onyx', 'raven', 'frost', 'storm', 'drift',
];

const NOUNS = [
  'fox', 'wolf', 'hawk', 'viper', 'cobra', 'lynx', 'rogue',
  'nexus', 'proxy', 'cipher', 'shield', 'blade', 'pulse', 'wraith',
  'echo', 'spark', 'node', 'orbit', 'flux', 'byte',
];

function generateRandomUsername(): string {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const num = Math.floor(Math.random() * 9000) + 1000;
  return `${adj}${noun}${num}`;
}

function generatePassword(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let pass = '';
  for (let i = 0; i < 20; i++) {
    pass += chars[Math.floor(Math.random() * chars.length)];
  }
  return pass;
}

// ─── Service ──────────────────────────────────────────────────────────────────

export class DisposableEmailService extends EventEmitter {
  private _account: MailAccount | null = null;
  private _messages: MailMessage[] = [];
  private _pollTimer: ReturnType<typeof setInterval> | null = null;
  private _domains: MailDomain[] = [];

  get account(): MailAccount | null { return this._account; }
  get messages(): MailMessage[] { return [...this._messages]; }

  // ── Fetch available domains ─────────────────────────────────────────────

  private async fetchDomains(): Promise<MailDomain[]> {
    if (this._domains.length > 0) return this._domains;

    try {
      const res = await fetch(`${API_BASE}/domains`, {
        headers: { 'Accept': 'application/ld+json' },
      });
      
      if (!res.ok) throw new Error(`Failed to fetch domains: ${res.status}`);
      
      const data = await res.json() as any;
      const members = data['hydra:member'] || data.member || data;
      
      this._domains = Array.isArray(members)
        ? members.filter((d: any) => d.isActive)
        : [];

      return this._domains;
    } catch (err: any) {
      console.error('[DisposableEmail] Domain fetch error:', err.message);
      throw err;
    }
  }

  // ── Create a new disposable account ─────────────────────────────────────

  async createAccount(): Promise<MailAccount> {
    // Stop polling for the old account
    this.stopPolling();

    const domains = await this.fetchDomains();
    if (domains.length === 0) {
      throw new Error('No email domains available');
    }

    const domain = domains[Math.floor(Math.random() * domains.length)].domain;
    const username = generateRandomUsername();
    const address = `${username}@${domain}`;
    const password = generatePassword();

    console.log(`[DisposableEmail] Creating account: ${address}`);

    // Step 1: Create account
    const createRes = await fetch(`${API_BASE}/accounts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/ld+json',
      },
      body: JSON.stringify({ address, password }),
    });

    if (!createRes.ok) {
      const err = await createRes.text();
      throw new Error(`Account creation failed (${createRes.status}): ${err}`);
    }

    const accountData = await createRes.json() as any;
    console.log(`[DisposableEmail] Account created:`, JSON.stringify(accountData).slice(0, 200));

    // Step 2: Get auth token (with retry — API sometimes needs propagation time)
    let tokenData: any = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      // Wait a bit for the account to propagate
      await new Promise(r => setTimeout(r, 1000 + attempt * 500));

      const tokenRes = await fetch(`${API_BASE}/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/ld+json',
        },
        body: JSON.stringify({ address, password }),
      });

      if (tokenRes.ok) {
        tokenData = await tokenRes.json();
        break;
      }

      if (attempt < 2) {
        console.log(`[DisposableEmail] Token attempt ${attempt + 1} failed, retrying...`);
      } else {
        const err = await tokenRes.text();
        throw new Error(`Token fetch failed after 3 attempts (${tokenRes.status}): ${err}`);
      }
    }

    this._account = {
      id: accountData.id || accountData['@id'],
      address,
      password,
      token: tokenData.token,
      createdAt: Date.now(),
    };

    this._messages = [];

    // Start polling for messages
    this.startPolling();

    this.emit('account-created', this._account);
    console.log(`[DisposableEmail] Account ready: ${address}`);
    return this._account;
  }

  // ── Fetch messages ──────────────────────────────────────────────────────

  async fetchMessages(): Promise<MailMessage[]> {
    if (!this._account) return [];

    try {
      const res = await fetch(`${API_BASE}/messages`, {
        headers: {
          'Authorization': `Bearer ${this._account.token}`,
          'Accept': 'application/ld+json',
        },
      });

      if (!res.ok) {
        if (res.status === 401) {
          // Token expired — account is gone
          console.warn('[DisposableEmail] Token expired');
          this.emit('token-expired');
          return this._messages;
        }
        throw new Error(`Message fetch failed: ${res.status}`);
      }

      const data = await res.json() as any;
      const members = data['hydra:member'] || data.member || data;
      
      const newMessages: MailMessage[] = Array.isArray(members)
        ? members.map((m: any) => ({
            id: m.id || m['@id'],
            from: m.from || { address: 'unknown', name: '' },
            to: m.to || [],
            subject: m.subject || '(no subject)',
            intro: m.intro || '',
            text: m.text || '',
            html: m.html || [],
            hasAttachments: m.hasAttachments || false,
            size: m.size || 0,
            seen: m.seen || false,
            createdAt: m.createdAt || new Date().toISOString(),
          }))
        : [];

      // Detect new messages
      const prevIds = new Set(this._messages.map(m => m.id));
      const freshMessages = newMessages.filter(m => !prevIds.has(m.id));
      
      if (freshMessages.length > 0) {
        this.emit('new-messages', freshMessages);
      }

      this._messages = newMessages;
      return this._messages;

    } catch (err: any) {
      console.error('[DisposableEmail] Message fetch error:', err.message);
      return this._messages;
    }
  }

  // ── Read a single message's full body ───────────────────────────────────

  async readMessage(messageId: string): Promise<MailMessage | null> {
    if (!this._account) return null;

    // Clean the message ID (remove /messages/ prefix if present)
    const cleanId = messageId.replace('/messages/', '');

    try {
      const res = await fetch(`${API_BASE}/messages/${cleanId}`, {
        headers: {
          'Authorization': `Bearer ${this._account.token}`,
          'Accept': 'application/ld+json',
        },
      });

      if (!res.ok) throw new Error(`Read message failed: ${res.status}`);

      const m = await res.json() as any;
      return {
        id: m.id || m['@id'],
        from: m.from || { address: 'unknown', name: '' },
        to: m.to || [],
        subject: m.subject || '(no subject)',
        intro: m.intro || '',
        text: m.text || '',
        html: m.html || [],
        hasAttachments: m.hasAttachments || false,
        size: m.size || 0,
        seen: m.seen || false,
        createdAt: m.createdAt || new Date().toISOString(),
      };
    } catch (err: any) {
      console.error('[DisposableEmail] Read message error:', err.message);
      return null;
    }
  }

  // ── Delete the account (cleanup) ────────────────────────────────────────

  async deleteAccount(): Promise<void> {
    this.stopPolling();

    if (this._account) {
      const cleanId = this._account.id.replace('/accounts/', '');
      try {
        await fetch(`${API_BASE}/accounts/${cleanId}`, {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${this._account.token}`,
          },
        });
        console.log(`[DisposableEmail] Account deleted: ${this._account.address}`);
      } catch (err: any) {
        console.warn('[DisposableEmail] Delete failed (not critical):', err.message);
      }
    }

    this._account = null;
    this._messages = [];
    this.emit('account-deleted');
  }

  // ── Polling ─────────────────────────────────────────────────────────────

  private startPolling(): void {
    if (this._pollTimer) clearInterval(this._pollTimer);
    
    this._pollTimer = setInterval(async () => {
      await this.fetchMessages();
    }, POLL_INTERVAL_MS);
  }

  private stopPolling(): void {
    if (this._pollTimer) {
      clearInterval(this._pollTimer);
      this._pollTimer = null;
    }
  }

  // ── Cleanup (called on app quit) ────────────────────────────────────────

  async cleanup(): Promise<void> {
    await this.deleteAccount();
    this.removeAllListeners();
  }

  // ── Serializable state for IPC ──────────────────────────────────────────

  getState(): { account: MailAccount | null; messages: MailMessage[] } {
    return {
      account: this._account ? { ...this._account } : null,
      messages: this._messages.map(m => ({ ...m })),
    };
  }
}
