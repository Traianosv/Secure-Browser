/**
 * core/routing/doh-manager.ts
 *
 * Intercepts requests in Electron, resolves the domain via DNS-over-HTTPS (DoH),
 * and routes the request to the resolved IP by rewriting the URL.
 * Bypasses TLS certificate errors caused by the IP SNI mismatch.
 */

import { app, session } from 'electron';
import net from 'net';
import { LRUCache } from 'lru-cache';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface DohProvider {
  name: string;
  url: string; // JSON API endpoint
}

export const KNOWN_PROVIDERS: Record<string, DohProvider> = {
  CLOUDFLARE: { name: 'Cloudflare', url: 'https://cloudflare-dns.com/dns-query' },
  GOOGLE: { name: 'Google', url: 'https://dns.google/resolve' },
  QUAD9: { name: 'Quad9', url: 'https://dns.quad9.net/dns-query' },
};

interface DohApiResponse {
  Status: number;
  Answer?: Array<{
    name: string;
    type: number;
    data: string;
  }>;
}

// ─── DohManager ───────────────────────────────────────────────────────────────

export class DohManager {
  private _provider: DohProvider;
  
  // Maps Hostname -> IP
  private _cache: LRUCache<string, string>;
  // Maps IP -> original Hostname (needed to fix the Host header after redirect)
  private _reverseCache: LRUCache<string, string>;
  
  private _activePartitions = new Set<string>();
  private _enabled: boolean = true;
  private _pendingResolutions = new Map<string, Promise<string | null>>();
  private _certListenerActive = false;

  constructor(initialProvider = KNOWN_PROVIDERS.CLOUDFLARE) {
    this._provider = initialProvider;

    // Cache up to 500 IPs.
    this._cache = new LRUCache({
      max: 500,
      ttl: 1000 * 60 * 60 * 2, // 2 hours
    });

    this._reverseCache = new LRUCache({
      max: 500,
      ttl: 1000 * 60 * 60 * 2,
    });
  }

  // ── Accessors ─────────────────────────────────────────────────────────────

  get provider(): DohProvider { return this._provider; }
  get isEnabled(): boolean { return this._enabled; }
  
  getProviderName(): string {
    return this._provider.name;
  }

  // ── Setup / Interception ──────────────────────────────────────────────────

  registerPartition(partition: string): void {
    if (this._activePartitions.has(partition)) return;
    this._activePartitions.add(partition);
    
    if (this._enabled) {
      this._applyToPartition(partition);
    }
  }

  unregisterPartition(partition: string): void {
    if (!this._activePartitions.has(partition)) return;
    this._activePartitions.delete(partition);
    
    try {
      const ses = session.fromPartition(partition);
      ses.webRequest.onBeforeRequest(null);
      ses.webRequest.onBeforeSendHeaders(null);
    } catch {}
  }

  start(): void {
    if (this._enabled) return;
    this._enabled = true;
    
    for (const partition of this._activePartitions) {
      this._applyToPartition(partition);
    }
  }

  private _applyToPartition(partition: string): void {
    const ses = session.fromPartition(partition);

    // 1. Intercept URL
    ses.webRequest.onBeforeRequest({ urls: ['*://*/*'] }, async (details, callback) => {
      if (!this._enabled) {
        return callback({});
      }

      try {
        const urlObj = new URL(details.url);
        const host = urlObj.hostname;

        if (!host || host === 'localhost' || host.endsWith('.local') || net.isIP(host)) {
          return callback({}); 
        }

        const resolvedIp = await this.resolveHostname(host);

        if (resolvedIp) {
           urlObj.hostname = resolvedIp;
           const newUrl = urlObj.toString();
           this._reverseCache.set(resolvedIp, host);
           return callback({ redirectURL: newUrl });
        }

        callback({});
      } catch (err) {
        console.error(`[DoH] Intercept error for ${details.url}:`, err);
        callback({});
      }
    });

    // 2. Restore Host header
    ses.webRequest.onBeforeSendHeaders({ urls: ['*://*/*'] }, (details, callback) => {
       if (!this._enabled) return callback({ requestHeaders: details.requestHeaders });

       try {
         const urlObj = new URL(details.url);
         const ipStr = urlObj.hostname;

         if (net.isIP(ipStr)) {
           const originalHost = this._reverseCache.get(ipStr);
           if (originalHost) {
             details.requestHeaders['Host'] = originalHost;
           }
         }
       } catch (e) {}

       callback({ requestHeaders: details.requestHeaders });
    });

    // 3. Setup Cert Bypass if not already created globally
    if (!this._certListenerActive) {
      this._certListenerActive = true;
      app.on('certificate-error', (event, webContents, url, error, certificate, callback) => {
        if (!this._enabled) return;
        try {
          const urlObj = new URL(url);
          if (net.isIP(urlObj.hostname) && this._reverseCache.has(urlObj.hostname)) {
            event.preventDefault();
            callback(true);
            return;
          }
        } catch (e) {}
        callback(false);
      });
    }

    console.log(`[DoH] Applied to partition: ${partition}`);
  }

  stop(): void {
    this._enabled = false;
    for (const partition of this._activePartitions) {
      try {
        const ses = session.fromPartition(partition);
        ses.webRequest.onBeforeRequest({ urls: [] }, (_, cb) => cb({}));
        ses.webRequest.onBeforeSendHeaders({ urls: [] }, (_, cb) => cb({}));
      } catch {}
    }
    this.clearCache();
  }

  // ── Resolution ────────────────────────────────────────────────────────────

  private async resolveHostname(host: string): Promise<string | null> {
    if (this._cache.has(host)) return this._cache.get(host)!;
    if (this._pendingResolutions.has(host)) return this._pendingResolutions.get(host)!;

    const promise = this._doResolve(host);
    this._pendingResolutions.set(host, promise);

    try {
      const ip = await promise;
      if (ip) this._cache.set(host, ip);
      return ip;
    } finally {
      this._pendingResolutions.delete(host);
    }
  }

  private async _doResolve(host: string): Promise<string | null> {
    try {
      const queryUrl = `${this._provider.url}?name=${encodeURIComponent(host)}&type=1`;
      const res = await fetch(queryUrl, {
        headers: { 'Accept': 'application/dns-json' },
        signal: AbortSignal.timeout(3000), 
      });

      if (!res.ok) return null;
      const data = (await res.json()) as DohApiResponse;

      if (data.Status === 0 && data.Answer && data.Answer.length > 0) {
         const aRecord = data.Answer.find(a => a.type === 1);
         if (aRecord && net.isIP(aRecord.data)) {
           return aRecord.data;
         }
      }
      return null;
    } catch (err) {
      return null;
    }
  }

  // ── Configuration ─────────────────────────────────────────────────────────

  setProvider(provider: DohProvider): void {
    this._provider = provider;
    this.clearCache(); // Invalidate old cache as user switched providers
    console.log(`[DoH] Provider set to ${provider.name} (${provider.url})`);
  }

  clearCache(): void {
    this._cache.clear();
    this._reverseCache.clear();
  }
}
