import { ChangeSet } from '../types';
import { ProjectData } from '../models/project';

export interface SyncStatus {
  isSyncing: boolean;
  lastSyncedAt: number | null;
  pendingChanges: number;
  error: string | null;
}

export interface SyncAdapter {
  pull(): Promise<ProjectData>;
  push(changes: ChangeSet[]): Promise<void>;
  subscribe(callback: (changes: ChangeSet[]) => void): () => void;
  getStatus(): SyncStatus;
}

export class LocalSyncAdapter implements SyncAdapter {
  private status: SyncStatus = {
    isSyncing: false,
    lastSyncedAt: null,
    pendingChanges: 0,
    error: null,
  };

  private subscribers: Set<(changes: ChangeSet[]) => void> = new Set();

  async pull(): Promise<ProjectData> {
    throw new Error('LocalSyncAdapter does not support pull. Use IndexedDB storage directly.');
  }

  async push(changes: ChangeSet[]): Promise<void> {
    this.status.isSyncing = true;
    try {
      await new Promise((resolve) => setTimeout(resolve, 100));
      this.status.lastSyncedAt = Date.now();
      this.status.pendingChanges = 0;
      this.status.error = null;
      this.notifySubscribers(changes);
    } catch (e) {
      this.status.error = e instanceof Error ? e.message : 'Sync failed';
      throw e;
    } finally {
      this.status.isSyncing = false;
    }
  }

  subscribe(callback: (changes: ChangeSet[]) => void): () => void {
    this.subscribers.add(callback);
    return () => {
      this.subscribers.delete(callback);
    };
  }

  getStatus(): SyncStatus {
    return { ...this.status };
  }

  private notifySubscribers(changes: ChangeSet[]): void {
    this.subscribers.forEach((callback) => {
      try {
        callback(changes);
      } catch (e) {
        console.error('Sync subscriber error:', e);
      }
    });
  }
}

export class MemorySyncAdapter implements SyncAdapter {
  private data: ProjectData | null = null;
  private status: SyncStatus = {
    isSyncing: false,
    lastSyncedAt: null,
    pendingChanges: 0,
    error: null,
  };

  private subscribers: Set<(changes: ChangeSet[]) => void> = new Set();

  constructor(initialData?: ProjectData) {
    this.data = initialData || null;
  }

  setData(data: ProjectData): void {
    this.data = data;
  }

  async pull(): Promise<ProjectData> {
    if (!this.data) {
      throw new Error('No data available');
    }
    return Promise.resolve(JSON.parse(JSON.stringify(this.data)));
  }

  async push(changes: ChangeSet[]): Promise<void> {
    this.status.isSyncing = true;
    try {
      await new Promise((resolve) => setTimeout(resolve, 50));
      this.status.lastSyncedAt = Date.now();
      this.status.pendingChanges = 0;
      this.status.error = null;
      this.notifySubscribers(changes);
    } catch (e) {
      this.status.error = e instanceof Error ? e.message : 'Sync failed';
      throw e;
    } finally {
      this.status.isSyncing = false;
    }
  }

  subscribe(callback: (changes: ChangeSet[]) => void): () => void {
    this.subscribers.add(callback);
    return () => {
      this.subscribers.delete(callback);
    };
  }

  getStatus(): SyncStatus {
    return { ...this.status };
  }

  private notifySubscribers(changes: ChangeSet[]): void {
    this.subscribers.forEach((callback) => {
      try {
        callback(changes);
      } catch (e) {
        console.error('Sync subscriber error:', e);
      }
    });
  }
}

export class HttpSyncAdapter implements SyncAdapter {
  private baseUrl: string;
  private status: SyncStatus = {
    isSyncing: false,
    lastSyncedAt: null,
    pendingChanges: 0,
    error: null,
  };

  private subscribers: Set<(changes: ChangeSet[]) => void> = new Set();
  private pollingInterval: ReturnType<typeof setInterval> | null = null;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  async pull(): Promise<ProjectData> {
    this.status.isSyncing = true;
    try {
      const response = await fetch(`${this.baseUrl}/api/project`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      const data = await response.json();
      this.status.lastSyncedAt = Date.now();
      this.status.error = null;
      return data;
    } catch (e) {
      this.status.error = e instanceof Error ? e.message : 'Pull failed';
      throw e;
    } finally {
      this.status.isSyncing = false;
    }
  }

  async push(changes: ChangeSet[]): Promise<void> {
    this.status.isSyncing = true;
    try {
      const response = await fetch(`${this.baseUrl}/api/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ changes, lastSyncedAt: this.status.lastSyncedAt }),
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      this.status.lastSyncedAt = Date.now();
      this.status.pendingChanges = 0;
      this.status.error = null;
      this.notifySubscribers(changes);
    } catch (e) {
      this.status.error = e instanceof Error ? e.message : 'Push failed';
      throw e;
    } finally {
      this.status.isSyncing = false;
    }
  }

  subscribe(callback: (changes: ChangeSet[]) => void): () => void {
    this.subscribers.add(callback);

    if (!this.pollingInterval) {
      this.pollingInterval = setInterval(() => {
        this.pull()
          .then(() => {
            this.notifySubscribers([]);
          })
          .catch(() => {});
      }, 30000);
    }

    return () => {
      this.subscribers.delete(callback);
      if (this.subscribers.size === 0 && this.pollingInterval) {
        clearInterval(this.pollingInterval);
        this.pollingInterval = null;
      }
    };
  }

  getStatus(): SyncStatus {
    return { ...this.status };
  }

  setPendingCount(count: number): void {
    this.status.pendingChanges = count;
  }

  private notifySubscribers(changes: ChangeSet[]): void {
    this.subscribers.forEach((callback) => {
      try {
        callback(changes);
      } catch (e) {
        console.error('Sync subscriber error:', e);
      }
    });
  }

  destroy(): void {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }
    this.subscribers.clear();
  }
}

let currentSyncAdapter: SyncAdapter | null = null;

export function setSyncAdapter(adapter: SyncAdapter | null): void {
  currentSyncAdapter = adapter;
}

export function getSyncAdapter(): SyncAdapter | null {
  return currentSyncAdapter;
}

export function hasSyncAdapter(): boolean {
  return currentSyncAdapter !== null;
}

export async function trySync(changes: ChangeSet[]): Promise<boolean> {
  if (!currentSyncAdapter) return false;

  try {
    await currentSyncAdapter.push(changes);
    return true;
  } catch (e) {
    console.warn('Sync failed, changes will be retried later:', e);
    return false;
  }
}

export const syncAdapter = {
  LocalSyncAdapter,
  MemorySyncAdapter,
  HttpSyncAdapter,
  setSyncAdapter,
  getSyncAdapter,
  hasSyncAdapter,
  trySync,
};

export default syncAdapter;
