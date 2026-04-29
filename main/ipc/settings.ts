import { ipcMain } from 'electron';
import { getConfig, setConfig, AppConfig } from '../../core/store/settings';

export function registerSettingsHandlers(): void {
  ipcMain.handle('settings:get-all', async () => {
    return {
      routingMode: getConfig('routingMode', 'TOR'),
      vpnConfig: getConfig('vpnConfig', null),
      dohProvider: getConfig('dohProvider', 'Cloudflare'),
      privacyPreset: getConfig('privacyPreset', 'HIGH'),
      autoRouteSwitch: getConfig('autoRouteSwitch', true),
      maskingSettings: getConfig('maskingSettings', {
        mouseJitter: true,
        typingDelay: true,
        scrollJitter: true,
        timingNoise: true,
        webrtcProtection: true,
      })
    };
  });

  ipcMain.handle('settings:set-value', async (_event, key: keyof AppConfig, value: any) => {
    setConfig(key, value);
    return true;
  });

  ipcMain.handle('settings:set-masking', async (_event, settings: any) => {
    setConfig('maskingSettings', settings);
    return true;
  });
}
