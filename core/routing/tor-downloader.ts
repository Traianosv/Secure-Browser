import * as fs from 'fs';
import * as path from 'path';
import * as https from 'https';
import { exec } from 'child_process';
import { app } from 'electron';
import { EventEmitter } from 'events';

const TOR_VERSION = '15.0.10';

export class TorDownloader extends EventEmitter {
  private getDownloadUrl(): string {
    const platform = process.platform;
    const arch = process.arch;

    let osName = '';
    let archName = '';

    if (platform === 'darwin') {
      osName = 'macos';
      archName = arch === 'arm64' ? 'aarch64' : 'x86_64';
    } else if (platform === 'win32') {
      osName = 'windows';
      archName = arch === 'x64' ? 'x86_64' : 'i686';
    } else if (platform === 'linux') {
      osName = 'linux';
      archName = arch === 'x64' ? 'x86_64' : (arch === 'arm64' ? 'aarch64' : 'i686');
    } else {
      throw new Error(`Unsupported platform: ${platform}`);
    }

    const filename = `tor-expert-bundle-${osName}-${archName}-${TOR_VERSION}.tar.gz`;
    return `https://dist.torproject.org/torbrowser/${TOR_VERSION}/${filename}`;
  }

  public getTorDir(): string {
    return path.join(app.getPath('userData'), 'tor-bin');
  }

  public getTorBinaryPath(): string {
    const torDir = this.getTorDir();
    const platform = process.platform;
    
    if (platform === 'win32') {
      return path.join(torDir, 'tor', 'tor.exe');
    }
    return path.join(torDir, 'tor', 'tor');
  }

  public isInstalled(): boolean {
    return fs.existsSync(this.getTorBinaryPath());
  }

  public async downloadAndInstall(): Promise<void> {
    if (this.isInstalled()) return;

    const url = this.getDownloadUrl();
    const torDir = this.getTorDir();
    
    if (!fs.existsSync(torDir)) {
      fs.mkdirSync(torDir, { recursive: true });
    }

    const archivePath = path.join(torDir, 'tor-bundle.tar.gz');

    await new Promise<void>((resolve, reject) => {
      this.emit('progress', { percent: 0, message: 'Downloading Tor...' });

      const file = fs.createWriteStream(archivePath);
      https.get(url, (response) => {
        if (response.statusCode !== 200) {
          reject(new Error(`Failed to download Tor: ${response.statusCode} ${response.statusMessage}`));
          return;
        }

        const totalBytes = parseInt(response.headers['content-length'] || '0', 10);
        let downloadedBytes = 0;

        response.on('data', (chunk) => {
          downloadedBytes += chunk.length;
          if (totalBytes > 0) {
            const percent = Math.floor((downloadedBytes / totalBytes) * 100);
            this.emit('progress', { percent, message: `Downloading Tor... ${percent}%` });
          }
        });

        response.pipe(file);

        file.on('finish', () => {
          file.close();
          resolve();
        });
      }).on('error', (err) => {
        fs.unlink(archivePath, () => {});
        reject(err);
      });
    });

    this.emit('progress', { percent: 100, message: 'Extracting Tor...' });

    await new Promise<void>((resolve, reject) => {
      exec(`tar -xzf "${archivePath}" -C "${torDir}"`, (error) => {
        if (error) {
          reject(new Error(`Failed to extract Tor: ${error.message}`));
          return;
        }
        
        fs.unlink(archivePath, () => {}); // Cleanup archive

        // Make binary executable
        const torBin = this.getTorBinaryPath();
        if (fs.existsSync(torBin) && process.platform !== 'win32') {
          fs.chmodSync(torBin, 0o755);
        }

        // macOS specific fixes: Quarantine and Code Signing (required for Apple Silicon)
        if (process.platform === 'darwin') {
          // Clear quarantine and provenance
          exec(`xattr -cr "${torDir}"`, () => {
            // Find and ad-hoc sign the tor binary and all dylibs
            exec(`find "${torDir}" -type f \\( -name "tor" -o -name "*.dylib" \\) -exec codesign --force -s - {} +`, () => {
              resolve();
            });
          });
        } else {
          resolve();
        }
      });
    });
  }
}
