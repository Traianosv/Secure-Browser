/**
 * core/routing/router.ts
 *
 * Routing manager — applies network proxy configuration to Electron
 * sessions so that all webview traffic is routed through the selected
 * mode (DIRECT / TOR / VPN).
 *
 * Uses Electron's session.setProxy() API.
 * Runs in the main process only.
 */

import { session } from 'electron';
import { TorController, TorStatus, TorStatusInfo, TorProgress } from './tor-controller';

// ─── Types ────────────────────────────────────────────────────────────────────

export type RouteMode = 'DIRECT' | 'TOR' | 'VPN' | 'DOUBLE_HOP';

export interface VpnConfig {
  proxyUrl: string;
  bypassRules?: string;
  isDoubleHop?: boolean;
  exitProxyUrl?: string; // For DOUBLE_HOP
}

export interface RouterStatus {
  mode: RouteMode;
  proxyUrl: string | null;
  torStatus: TorStatusInfo;
  vpnConfig: VpnConfig | null;
}

// ─── Proxy Rule Builders ──────────────────────────────────────────────────────

function directProxyRules(): Electron.ProxyConfig {
  return { proxyRules: '' };
}

function torProxyRules(port: number): Electron.ProxyConfig {
  return {
    proxyRules: `socks5://127.0.0.1:${port}`,
    proxyBypassRules: '<local>',
  };
}

function vpnProxyRules(config: VpnConfig): Electron.ProxyConfig {
  return {
    proxyRules: config.proxyUrl,
    proxyBypassRules: config.bypassRules || '<local>',
  };
}

// ─── Router ───────────────────────────────────────────────────────────────────

export class Router {
  private _mode: RouteMode = 'DIRECT';
  private _vpnConfig: VpnConfig | null = null;
  private _torController: TorController;
  private _activePartitions = new Set<string>();

  /**
   * @param torController — Optional pre-configured TorController instance
   */
  constructor(torController?: TorController) {
    this._torController = torController ?? new TorController();
  }

  // ── Session Management ────────────────────────────────────────────────────
  
  /**
   * Register a dynamic partition (e.g., from a new tab) to have routing rules applied.
   */
  async registerPartition(partition: string): Promise<void> {
    this._activePartitions.add(partition);
    // Apply current rules to the new partition immediately
    await this._applyProxyToPartition(partition, this._getCurrentProxyRules());
  }

  /**
   * Unregister a partition when the tab is closed.
   */
  unregisterPartition(partition: string): void {
    this._activePartitions.delete(partition);
  }

  // ── Accessors ─────────────────────────────────────────────────────────────

  get mode(): RouteMode { return this._mode; }
  get torController(): TorController { return this._torController; }

  getStatus(): RouterStatus {
    return {
      mode: this._mode,
      proxyUrl: this._getProxyUrl(),
      torStatus: this._torController.getStatus(),
      vpnConfig: this._vpnConfig ? { ...this._vpnConfig } : null,
    };
  }

  // ── Set Route Mode ────────────────────────────────────────────────────────

  async setDirect(): Promise<void> {
    if (this._torController.status === 'connected' || this._torController.status === 'connecting') {
      this._torController.stop();
    }
    this._mode = 'DIRECT';
    await this._applyProxy(directProxyRules());
    console.log('[Router] Mode set to DIRECT');
  }

  async setTor(onProgress?: (p: TorProgress) => void): Promise<void> {
    this._mode = 'TOR';
    if (onProgress) this._torController.on('progress', onProgress);

    try {
      if (this._torController.status !== 'connected') {
        await this._torController.start();
      }
      await this._applyProxy(torProxyRules(this._torController.socksPort));
      console.log(`[Router] Mode set to TOR (socks5://127.0.0.1:${this._torController.socksPort})`);
    } catch (err) {
      console.error('[Router] Tor failed, falling back to DIRECT:', err);
      this._mode = 'DIRECT';
      await this._applyProxy(directProxyRules());
      throw err;
    } finally {
      if (onProgress) this._torController.removeListener('progress', onProgress);
    }
  }

  async setVpn(config: VpnConfig): Promise<void> {
    if (this._torController.status === 'connected' || this._torController.status === 'connecting') {
      this._torController.stop();
    }
    this._mode = 'VPN';
    this._vpnConfig = config;
    await this._applyProxy(vpnProxyRules(config));
    console.log(`[Router] Mode set to VPN (${config.proxyUrl})`);
  }

  async setMode(mode: RouteMode, vpnConfig?: VpnConfig): Promise<void> {
    switch (mode) {
      case 'DIRECT': return this.setDirect();
      case 'TOR': return this.setTor();
      case 'VPN':
        if (!vpnConfig) throw new Error('VPN mode requires a VpnConfig');
        return this.setVpn(vpnConfig);
    }
  }

  // ── Cleanup ───────────────────────────────────────────────────────────────

  async cleanup(): Promise<void> {
    this._torController.cleanup();
    await this._applyProxy(directProxyRules());
  }

  // ── Private ───────────────────────────────────────────────────────────────

  private _getProxyUrl(): string | null {
    switch (this._mode) {
      case 'DIRECT': return null;
      case 'TOR': return `socks5://127.0.0.1:${this._torController.socksPort}`;
      case 'VPN': return this._vpnConfig?.proxyUrl ?? null;
      case 'DOUBLE_HOP': return this._vpnConfig?.proxyUrl ?? null; // Simplified for now
      default: return null;
    }
  }

  private _getCurrentProxyRules(): Electron.ProxyConfig {
    switch (this._mode) {
      case 'DIRECT': return directProxyRules();
      case 'TOR': return torProxyRules(this._torController.socksPort);
      case 'VPN': return vpnProxyRules(this._vpnConfig!);
      case 'DOUBLE_HOP': return vpnProxyRules(this._vpnConfig!); // Chaining happens at node level
      default: return directProxyRules();
    }
  }

  private async _applyProxyToPartition(partition: string, config: Electron.ProxyConfig): Promise<void> {
    const ses = session.fromPartition(partition);
    await ses.setProxy(config);
  }

  private async _applyProxy(config: Electron.ProxyConfig): Promise<void> {
    // Apply to all tracked partitions
    for (const partition of this._activePartitions) {
      await this._applyProxyToPartition(partition, config);
    }
    // Apply to default session
    await session.defaultSession.setProxy(config);
  }
}
