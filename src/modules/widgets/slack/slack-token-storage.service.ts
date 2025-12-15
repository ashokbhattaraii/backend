import { Injectable, Logger } from '@nestjs/common';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';

interface StoredTokens {
  teamId: string;
  teamName?: string;
  botToken: string;
  botUserId?: string;
  userToken?: string;
  userId?: string;
  signingSecret?: string;
  appToken?: string;
  channels?: Array<{
    id: string;
    name: string;
    is_private?: boolean;
    is_archived?: boolean;
    is_member?: boolean;
  }>;
  installedAt: string;
  updatedAt: string;
}

interface TokenStorage {
  [teamId: string]: StoredTokens;
}

@Injectable()
export class SlackTokenStorageService {
  private readonly logger = new Logger(SlackTokenStorageService.name);
  private readonly storagePath: string;
  private readonly storageFile: string;

  constructor() {
    // Store tokens in a data directory
    this.storagePath = join(process.cwd(), 'data');
    this.storageFile = join(this.storagePath, 'slack-tokens.json');

    // Create data directory if it doesn't exist
    if (!existsSync(this.storagePath)) {
      mkdirSync(this.storagePath, { recursive: true });
      this.logger.log(`Created storage directory: ${this.storagePath}`);
    }

    // Initialize storage file if it doesn't exist
    if (!existsSync(this.storageFile)) {
      this.writeStorage({});
      this.logger.log(`Initialized storage file: ${this.storageFile}`);
    }
  }

  /**
   * Save tokens for a team
   */
  async saveTokens(teamId: string, tokens: StoredTokens): Promise<void> {
    try {
      const storage = this.readStorage();
      storage[teamId] = {
        ...tokens,
        updatedAt: new Date().toISOString(),
      };
      this.writeStorage(storage);
      this.logger.log(`Saved tokens for team: ${teamId}`);
    } catch (error) {
      this.logger.error(`Failed to save tokens for team ${teamId}:`, error);
      throw error;
    }
  }

  /**
   * Get tokens for a team
   */
  async getTokens(teamId: string): Promise<StoredTokens | null> {
    try {
      const storage = this.readStorage();
      return storage[teamId] || null;
    } catch (error) {
      this.logger.error(`Failed to get tokens for team ${teamId}:`, error);
      return null;
    }
  }

  /**
   * Get all stored tokens
   */
  async getAllTokens(): Promise<StoredTokens[]> {
    try {
      const storage = this.readStorage();
      return Object.values(storage);
    } catch (error) {
      this.logger.error('Failed to get all tokens:', error);
      return [];
    }
  }

  /**
   * Delete tokens for a team
   */
  async deleteTokens(teamId: string): Promise<void> {
    try {
      const storage = this.readStorage();
      delete storage[teamId];
      this.writeStorage(storage);
      this.logger.log(`Deleted tokens for team: ${teamId}`);
    } catch (error) {
      this.logger.error(`Failed to delete tokens for team ${teamId}:`, error);
      throw error;
    }
  }

  /**
   * Read storage from file
   */
  private readStorage(): TokenStorage {
    try {
      const content = readFileSync(this.storageFile, 'utf-8');
      return JSON.parse(content);
    } catch (error) {
      this.logger.error('Failed to read storage:', error);
      return {};
    }
  }

  /**
   * Write storage to file
   */
  private writeStorage(storage: TokenStorage): void {
    try {
      writeFileSync(
        this.storageFile,
        JSON.stringify(storage, null, 2),
        'utf-8',
      );
    } catch (error) {
      this.logger.error('Failed to write storage:', error);
      throw error;
    }
  }
}
