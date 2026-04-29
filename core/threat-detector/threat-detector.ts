import { net } from 'electron';

/**
 * core/threat-detector/threat-detector.ts
 * 
 * Anti-Detection and Threat Intelligence services.
 */

export interface IpStatus {
  ip: string;
  isTor: boolean;
  timestamp: number;
}

export class ThreatDetector {
  /**
   * Check if the current exit IP is a known Tor exit node.
   * Calls the Tor Project API.
   */
  async checkExitIpStatus(): Promise<IpStatus> {
    return new Promise((resolve, reject) => {
      // Use Electron's net.fetch which handles proxy settings automatically 
      // if called from the correct context, or we can use the default session.
      const request = net.request('https://check.torproject.org/api/ip');
      
      request.on('response', (response) => {
        let body = '';
        response.on('data', (chunk) => { body += chunk; });
        response.on('end', () => {
          try {
            const data = JSON.parse(body);
            resolve({
              ip: data.IP,
              isTor: data.IsTor,
              timestamp: Date.now()
            });
          } catch (e) {
            reject(new Error('Failed to parse IP status response'));
          }
        });
      });

      request.on('error', (err) => {
        reject(err);
      });

      request.end();
    });
  }

  /**
   * Blocking patterns for Tor/VPN detection.
   */
  private blockPatterns = [
    /You are using Tor/i,
    /Access denied/i,
    /blocked/i,
    /detected as proxy/i,
    /suspicious activity/i,
    /One more step/i, // Cloudflare
    /Please turn off your VPN/i
  ];

  /**
   * Scans a string for block indicators.
   */
  scanForBlocks(content: string): boolean {
    return this.blockPatterns.some(pattern => pattern.test(content));
  }
}
