import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { app } from 'electron';

/**
 * core/vault/vault-manager.ts
 * 
 * Secure identity vault manager.
 * Handles AES-256-GCM encryption/decryption of the vault file.
 * Key derivation uses PBKDF2 (100,000 iterations, SHA-256).
 */

const ITERATIONS = 100000;
const KEY_LENGTH = 32; // AES-256
const SALT_LENGTH = 16;
const IV_LENGTH = 12; // GCM recommended
const AUTH_TAG_LENGTH = 16;

export interface VaultEntry {
  id: string;
  type: 'identity' | 'email' | 'fingerprint';
  label: string;
  data: any;
  createdAt: number;
}

export interface VaultData {
  entries: VaultEntry[];
  settings: {
    autoLockMinutes: number;
  };
}

export class VaultManager {
  private vaultPath: string;
  private saltPath: string;

  constructor() {
    const userData = app.getPath('userData');
    this.vaultPath = path.join(userData, 'vault.enc');
    this.saltPath = path.join(userData, 'vault.salt');
  }

  /**
   * Derive encryption key from master password.
   */
  private async deriveKey(password: string, salt: Buffer): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      crypto.pbkdf2(password, salt, ITERATIONS, KEY_LENGTH, 'sha256', (err, key) => {
        if (err) reject(err);
        else resolve(key);
      });
    });
  }

  /**
   * Get or create a persistent salt.
   */
  private async getSalt(): Promise<Buffer> {
    try {
      return await fs.readFile(this.saltPath);
    } catch {
      const salt = crypto.randomBytes(SALT_LENGTH);
      await fs.writeFile(this.saltPath, salt);
      return salt;
    }
  }

  /**
   * Encrypt and save vault data.
   */
  async save(data: VaultData, password: string): Promise<void> {
    const salt = await this.getSalt();
    const key = await this.deriveKey(password, salt);
    const iv = crypto.randomBytes(IV_LENGTH);

    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([
      cipher.update(JSON.stringify(data), 'utf8'),
      cipher.final()
    ]);
    const tag = cipher.getAuthTag();

    // File structure: IV(12) + Tag(16) + EncryptedData
    const result = Buffer.concat([iv, tag, encrypted]);
    await fs.writeFile(this.vaultPath, result);
  }

  /**
   * Load and decrypt vault data.
   */
  async load(password: string): Promise<VaultData> {
    try {
      const fileBuffer = await fs.readFile(this.vaultPath);
      const salt = await this.getSalt();
      const key = await this.deriveKey(password, salt);

      const iv = fileBuffer.subarray(0, IV_LENGTH);
      const tag = fileBuffer.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
      const encrypted = fileBuffer.subarray(IV_LENGTH + AUTH_TAG_LENGTH);

      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(tag);

      const decrypted = Buffer.concat([
        decipher.update(encrypted),
        decipher.final()
      ]);

      return JSON.parse(decrypted.toString('utf8'));
    } catch (err) {
      if ((err as any).code === 'ENOENT') {
        // New vault
        return { entries: [], settings: { autoLockMinutes: 5 } };
      }
      throw new Error('Vault decryption failed. Incorrect password?');
    }
  }

  /**
   * Clear the vault (delete file).
   */
  async clear(): Promise<void> {
    try {
      await fs.unlink(this.vaultPath);
      await fs.unlink(this.saltPath);
    } catch {}
  }
}
