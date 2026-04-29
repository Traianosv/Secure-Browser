/**
 * core/routing/tor-controller.ts
 *
 * Manages the Tor SOCKS5 proxy process lifecycle.
 * Runs in the Electron main process (Node.js context).
 *
 * Events emitted:
 *   'connecting'  — Tor process started, bootstrapping
 *   'progress'    — Bootstrap progress update { percent, message }
 *   'connected'   — Bootstrapped 100%, SOCKS5 proxy ready
 *   'error'       — Fatal error (Tor not found, crash, etc.)
 *   'stopped'     — Tor process terminated
 */

import { EventEmitter } from 'events';
import { ChildProcess, spawn, execSync } from 'child_process';
import path from 'path';
import { TorDownloader } from './tor-downloader';
import { app } from 'electron';

// ─── Types ────────────────────────────────────────────────────────────────────

export type TorStatus =
  | 'stopped'
  | 'connecting'
  | 'connected'
  | 'error';

export interface TorProgress {
  percent: number;
  message: string;
}

export interface TorStatusInfo {
  status: TorStatus;
  progress: TorProgress;
  pid: number | null;
  error: string | null;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const DEFAULT_SOCKS_PORT = 9050;
const DEFAULT_CONTROL_PORT = 9051;

/** Common paths to search for the Tor binary across platforms. */
const TOR_SEARCH_PATHS: Record<string, string[]> = {
  darwin: [
    '/opt/homebrew/bin/tor',
    '/usr/local/bin/tor',
    '/usr/bin/tor',
    '/Applications/Tor Browser.app/Contents/MacOS/tor',
    '/Applications/Tor Browser.app/Contents/Resources/TorBrowser/Tor/tor',
  ],
  linux: [
    '/usr/bin/tor',
    '/usr/local/bin/tor',
    '/snap/bin/tor',
  ],
  win32: [
    'C:\\Program Files\\Tor Browser\\Browser\\TorBrowser\\Tor\\tor.exe',
    'C:\\Program Files (x86)\\Tor Browser\\Browser\\TorBrowser\\Tor\\tor.exe',
  ],
};

// Add LOCALAPPDATA path if available
if (process.platform === 'win32' && process.env.LOCALAPPDATA) {
  TOR_SEARCH_PATHS.win32.push(path.join(process.env.LOCALAPPDATA, 'Tor Browser\\Browser\\TorBrowser\\Tor\\tor.exe'));
}

// ─── Bootstrap progress regex ─────────────────────────────────────────────────
// Tor logs: "Bootstrapped 45% (loading_keys): Loading authority key certs"
const BOOTSTRAP_RE = /Bootstrapped (\d+)%\s*(?:\(([^)]*)\))?:?\s*(.*)/i;

// ─── TorController ────────────────────────────────────────────────────────────

export class TorController extends EventEmitter {
  private process: ChildProcess | null = null;
  private _status: TorStatus = 'stopped';
  private _progress: TorProgress = { percent: 0, message: '' };
  private _error: string | null = null;
  private _torBinaryPath: string | null = null;
  private _socksPort: number;
  private _dataDir: string;
  private _downloader: TorDownloader;

  constructor(options?: {
    socksPort?: number;
    dataDir?: string;
  }) {
    super();
    this._socksPort = options?.socksPort ?? DEFAULT_SOCKS_PORT;
    this._dataDir = options?.dataDir ?? '';
    this._downloader = new TorDownloader();
  }

  // ── Accessors ─────────────────────────────────────────────────────────────

  get status(): TorStatus { return this._status; }
  get progress(): TorProgress { return this._progress; }
  get socksPort(): number { return this._socksPort; }

  getStatus(): TorStatusInfo {
    return {
      status: this._status,
      progress: { ...this._progress },
      pid: this.process?.pid ?? null,
      error: this._error,
    };
  }

  // ── Check if Tor is installed ─────────────────────────────────────────────

  /**
   * Locate the Tor binary. Returns the path if found, null otherwise.
   * Checks `which tor` first, then falls back to known paths.
   */
  findTorBinary(): string | null {
    if (this._torBinaryPath) return this._torBinaryPath;

    // Try `which` / `where` first
    try {
      const cmd = process.platform === 'win32' ? 'where tor' : 'which tor';
      const result = execSync(cmd, { encoding: 'utf8', timeout: 5000 }).trim();
      if (result) {
        this._torBinaryPath = result.split('\n')[0].trim();
        return this._torBinaryPath;
      }
    } catch {
      // Not found via PATH
    }

    // Check known platform-specific paths
    const fs = require('fs');
    const paths = TOR_SEARCH_PATHS[process.platform] ?? [];
    
    // Check if Tor Downloader has it installed
    if (this._downloader.isInstalled()) {
      paths.unshift(this._downloader.getTorBinaryPath());
    }

    for (const p of paths) {
      try {
        if (fs.existsSync(p)) {
          this._torBinaryPath = p;
          return p;
        }
      } catch {
        continue;
      }
    }

    return null;
  }

  /**
   * Returns true if Tor binary is found on the system.
   */
  isTorInstalled(): boolean {
    return this.findTorBinary() !== null;
  }

  // ── Start Tor ─────────────────────────────────────────────────────────────

  /**
   * Start the Tor SOCKS5 proxy as a child process.
   * Resolves when bootstrap reaches 100%.
   * Rejects if Tor is not installed, fails to start, or times out.
   */
  async start(timeoutMs = 60000): Promise<void> {
    // Already running?
    if (this._status === 'connected' || this._status === 'connecting') {
      if (this._status === 'connected') return;
      // Wait for the existing connection attempt
      return new Promise((resolve, reject) => {
        this.once('connected', resolve);
        this.once('error', (err) => reject(new Error(err)));
      });
    }

    let torBin = this.findTorBinary();
    if (!torBin) {
      this._status = 'connecting';
      this._progress = { percent: 0, message: 'Downloading Tor...' };
      this.emit('connecting');
      this.emit('progress', { ...this._progress });

      try {
        this._downloader.on('progress', (p) => {
          this._progress = p;
          this.emit('progress', { ...this._progress });
        });
        await this._downloader.downloadAndInstall();
        torBin = this.findTorBinary();
      } catch (err: any) {
        this._status = 'error';
        this._error = `Failed to install Tor: ${err.message}`;
        if (this.listenerCount('error') > 0) {
          this.emit('error', this._error);
        }
        throw new Error(this._error);
      } finally {
        this._downloader.removeAllListeners('progress');
      }
    }

    if (!torBin) {
      this._status = 'error';
      this._error = 'Tor binary not found and failed to download';
      if (this.listenerCount('error') > 0) {
        this.emit('error', this._error);
      }
      throw new Error(this._error);
    }

    // Kill any zombie Tor processes from our specific tor-bin folder
    try {
      if (process.platform === 'win32') {
        execSync(`taskkill /F /IM tor.exe /T`, { stdio: 'ignore' });
      } else {
        execSync(`pkill -f "tor-bin/tor/tor"`, { stdio: 'ignore' });
      }
    } catch (e) {
      // Ignore errors if no process is found
    }

    return new Promise<void>((resolve, reject) => {
      this._status = 'connecting';
      this._progress = { percent: 0, message: 'Starting Tor process...' };
      this._error = null;
      this.emit('connecting');
      this.emit('progress', { ...this._progress });

      // Build args
      const args: string[] = [
        '--SocksPort', String(this._socksPort),
        '--RunAsDaemon', '0',
        '--Log', 'notice stdout',
      ];

      // Optional: isolated data directory
      if (this._dataDir) {
        args.push('--DataDirectory', this._dataDir);
      }

      console.log(`[TorController] Starting: ${torBin} ${args.join(' ')}`);

      try {
        this.process = spawn(torBin, args, {
          stdio: ['ignore', 'pipe', 'pipe'],
          detached: false,
        });
      } catch (err: any) {
        this._status = 'error';
        this._error = `Failed to spawn Tor: ${err.message}`;
        this.emit('error', this._error);
        reject(new Error(this._error));
        return;
      }

      // Timeout
      const timer = setTimeout(() => {
        if (this._status === 'connecting') {
          this._status = 'error';
          this._error = `Tor bootstrap timed out after ${timeoutMs / 1000}s`;
          this.emit('error', this._error);
          this.stop();
          reject(new Error(this._error));
        }
      }, timeoutMs);

      // Parse stdout for bootstrap progress
      this.process.stdout?.on('data', (data: Buffer) => {
        const lines = data.toString().split('\n');
        for (const line of lines) {
          if (!line.trim()) continue;
          console.log(`[tor] ${line}`);

          const match = line.match(BOOTSTRAP_RE);
          if (match) {
            const percent = parseInt(match[1], 10);
            const message = match[3]?.trim() || match[2] || '';
            this._progress = { percent, message };
            this.emit('progress', { ...this._progress });

            if (percent >= 100) {
              clearTimeout(timer);
              this._status = 'connected';
              this.emit('connected');
              resolve();
            }
          }
        }
      });

      // Stderr → log
      this.process.stderr?.on('data', (data: Buffer) => {
        const text = data.toString().trim();
        if (text) console.warn(`[tor:err] ${text}`);
      });

      // Process exited unexpectedly
      this.process.on('exit', (code, signal) => {
        clearTimeout(timer);
        console.log(`[TorController] Process exited: code=${code} signal=${signal}`);
        const wasConnecting = this._status === 'connecting';
        this._status = 'stopped';
        this.process = null;
        this.emit('stopped');

        if (wasConnecting) {
          this._error = `Tor process exited during bootstrap (code ${code})`;
          if (this.listenerCount('error') > 0) {
            this.emit('error', this._error);
          }
          reject(new Error(this._error));
        }
      });

      this.process.on('error', (err) => {
        clearTimeout(timer);
        this._status = 'error';
        this._error = err.message;
        if (this.listenerCount('error') > 0) {
          this.emit('error', this._error);
        }
        reject(err);
      });
    });
  }

  // ── Stop Tor ──────────────────────────────────────────────────────────────

  /**
   * Gracefully stop the Tor process.
   */
  stop(): void {
    if (this.process) {
      console.log('[TorController] Stopping Tor process...');
      try {
        // SIGTERM for graceful shutdown
        this.process.kill('SIGTERM');
      } catch {
        // Force kill if SIGTERM fails
        try {
          this.process.kill('SIGKILL');
        } catch { /* already dead */ }
      }
      this.process = null;
    }
    this._status = 'stopped';
    this._progress = { percent: 0, message: '' };
    this._error = null;
    this.emit('stopped');
  }

  // ── Cleanup on app exit ───────────────────────────────────────────────────

  /**
   * Call this when the app is about to quit.
   */
  cleanup(): void {
    this.stop();
    this.removeAllListeners();
  }
}
