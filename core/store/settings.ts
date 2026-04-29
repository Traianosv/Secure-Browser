import Store from 'electron-store';
import { RouteMode, VpnConfig } from '../routing/router';
import { DohProvider } from '../routing/doh-manager';

export interface AppConfig {
  routingMode: RouteMode;
  vpnConfig: VpnConfig | null;
  dohProvider: string;
  privacyPreset: 'STANDARD' | 'HIGH' | 'MAXIMUM' | 'CUSTOM';
  autoRouteSwitch: boolean;
  maskingSettings: {
    mouseJitter: boolean;
    typingDelay: boolean;
    scrollJitter: boolean;
    timingNoise: boolean;
    webrtcProtection: boolean;
  };
}

const schema = {
  routingMode: {
    type: 'string',
    enum: ['DIRECT', 'TOR', 'VPN'],
    default: 'TOR',
  },
  vpnConfig: {
    type: ['object', 'null'],
    default: null,
  },
  dohProvider: {
    type: 'string',
    default: 'Cloudflare',
  },
  privacyPreset: {
    type: 'string',
    enum: ['STANDARD', 'HIGH', 'MAXIMUM', 'CUSTOM'],
    default: 'HIGH',
  },
  autoRouteSwitch: {
    type: 'boolean',
    default: true,
  },
  maskingSettings: {
    type: 'object',
    properties: {
      mouseJitter: { type: 'boolean' },
      typingDelay: { type: 'boolean' },
      scrollJitter: { type: 'boolean' },
      timingNoise: { type: 'boolean' },
      webrtcProtection: { type: 'boolean' },
    },
    default: {
      mouseJitter: true,
      typingDelay: true,
      scrollJitter: true,
      timingNoise: true,
      webrtcProtection: true,
    },
  },
} as const;

let storeInstance: Store<AppConfig> | null = null;

export function initStore(): Store<AppConfig> {
  if (!storeInstance) {
    storeInstance = new Store<AppConfig>({ schema } as any);
  }
  return storeInstance;
}

export function getConfig<K extends keyof AppConfig>(key: K, defaultValue: AppConfig[K]): AppConfig[K] {
  if (!storeInstance) throw new Error('Store not initialized');
  return (storeInstance as any).get(key, defaultValue);
}

export function setConfig<K extends keyof AppConfig>(key: K, value: AppConfig[K]) {
  if (!storeInstance) throw new Error('Store not initialized');
  (storeInstance as any).set(key, value);
}
