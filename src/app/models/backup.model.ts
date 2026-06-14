// backup.model.ts
export type SyncStatus = 'idle' | 'running' | 'done' | 'error';

export interface TableSyncState {
  table: string;
  label: string;
  icon: string;
  total: number;       // total unsynced
  synced: number;      // sudah diproses batch ini
  status: SyncStatus;
  errorMsg?: string;
}

export interface DataCounts {
  books: number;
  sessions: number;
  configs: number;
}