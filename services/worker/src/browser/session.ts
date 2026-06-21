/**
 * Session vault — loads/saves per-account Playwright storage state (cookies +
 * localStorage). In production these blobs are envelope-encrypted in the DB
 * (connected_accounts.encrypted_session) and fetched over the web app's secured
 * API; never written to disk in plaintext. This interface keeps the worker
 * decoupled from the storage mechanism.
 */

export interface StorageState {
  cookies: unknown[];
  origins: unknown[];
}

export interface SessionVault {
  load(accountId: string): Promise<StorageState | null>;
  save(accountId: string, state: StorageState): Promise<void>;
}

/** Demo vault: in-memory, empty. Swap for the encrypted DB-backed vault. */
export class InMemorySessionVault implements SessionVault {
  private store = new Map<string, StorageState>();
  async load(accountId: string) {
    return this.store.get(accountId) ?? null;
  }
  async save(accountId: string, state: StorageState) {
    this.store.set(accountId, state);
  }
}
