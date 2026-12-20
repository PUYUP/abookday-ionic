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

/** Number of rows per table */
export type DataCounts = Record<string, number>;
