import { inject, Injectable } from '@angular/core';
import { Subject } from 'rxjs';
import { SupabaseService } from './supabase.service';
import { SQLiteDBConnection } from '@capacitor-community/sqlite';
import { TableSyncState } from '../models/backup.model';

const BATCH_SIZE = 50;

interface TableConfig {
    label: string;
    conflictCol: string;  // kolom atau kombinasi kolom untuk onConflict
    columnMap?: Record<string, string>;
}

const TABLE_CONFIG: Record<string, TableConfig> = {
    books: { label: 'Books', conflictCol: 'id' },
    sessions: {
        label: 'Sessions',
        conflictCol: 'id',
        columnMap: {
            book: 'book_id',
        }
    },
    configs: { label: 'Configs', conflictCol: 'user_id,key' },
};

@Injectable({ providedIn: 'root' })
export class BackupService {

    supabase = inject(SupabaseService);
    readonly progress$ = new Subject<TableSyncState>();

    private db!: SQLiteDBConnection;

    setDatabase(db: SQLiteDBConnection): void {
        this.db = db;
    }

    async getUnsyncedCounts() {
        const [books, sessions, configs] = await Promise.all([
            this.db.query(`SELECT COUNT(*) as c FROM books WHERE synced_at IS NULL`),
            this.db.query(`SELECT COUNT(*) as c FROM sessions WHERE synced_at IS NULL`),
            this.db.query(`SELECT COUNT(*) as c FROM configs WHERE synced_at IS NULL`),
        ]);
        return {
            books: books.values?.[0]?.c ?? 0,
            sessions: sessions.values?.[0]?.c ?? 0,
            configs: configs.values?.[0]?.c ?? 0,
        };
    }

    async syncAll() {
        const userId = await this.resolveUserId();
        for (const table of Object.keys(TABLE_CONFIG)) {
            await this.syncTable(table, userId);
        }
    }

    private async resolveUserId(): Promise<string> {
        const user = await this.supabase.getUser();
        if (!user?.id) throw new Error('User belum login. Tidak bisa sync.');
        return user.id;
    }

    private async syncTable(table: string, userId: string) {
        const cfg = TABLE_CONFIG[table];
        // Untuk configs, local id tetap 'key' (bukan composite)
        const localIdCol = table === 'configs' ? 'key' : cfg.conflictCol;

        const result = await this.db.query(
            `SELECT * FROM ${table} WHERE synced_at IS NULL`
        );
        const rows: any[] = result.values ?? [];
        const total = rows.length;

        const state: TableSyncState = {
            table,
            label: cfg.label,
            icon: this.iconFor(table),
            total,
            synced: 0,
            status: 'running',
        };
        this.progress$.next({ ...state });

        if (total === 0) {
            this.progress$.next({ ...state, status: 'done' });
            return;
        }

        for (let i = 0; i < rows.length; i += BATCH_SIZE) {
            const batch = rows
                .slice(i, i + BATCH_SIZE)
                .map(row => this.sanitizeRow({ ...row, user_id: userId }, table));

            const { error } = await this.supabase.client
                .from(table)
                .upsert(batch, { onConflict: cfg.conflictCol, ignoreDuplicates: false });

            if (error) {
                this.progress$.next({ ...state, status: 'error', errorMsg: error.message });
                throw new Error(`Sync failed ${cfg.label}: ${error.message}`);
            }

            // Tandai sudah tersync di SQLite
            const ids = batch.map((r: any) => r[localIdCol]);
            const placeholders = ids.map(() => '?').join(',');
            await this.db.run(
                `UPDATE ${table} SET synced_at = datetime('now') WHERE ${localIdCol} IN (${placeholders})`,
                ids
            );

            state.synced = Math.min(i + BATCH_SIZE, total);
            this.progress$.next({ ...state });
        }

        this.progress$.next({ ...state, synced: total, status: 'done' });
    }

    // Kolom INTEGER per tabel — SQLite kadang mengembalikan float karena JS number
    private readonly INTEGER_COLS: Record<string, string[]> = {
        books: [
            'id', 'pages', 'last_read_page', 'last_session_id',
            'progress', 'seconds_read', 'active',
        ],
        sessions: [
            'id', 'book', 'from_page', 'to_page',
            'seconds_read', 'target_seconds',
        ],
        configs: [],
    };

    private sanitizeRow(
        row: Record<string, any>,
        table: string
    ): Record<string, any> {
        const intCols = new Set(this.INTEGER_COLS[table] ?? []);
        const colMap = TABLE_CONFIG[table].columnMap ?? {};
        const sanitized: Record<string, any> = {};

        for (const [col, val] of Object.entries(row)) {
            const targetCol = colMap[col] ?? col;
            sanitized[targetCol] =
                intCols.has(col) &&
                    val !== null &&
                    val !== undefined
                    ? Math.trunc(Number(val))
                    : val;
        }

        return sanitized;
    }

    private iconFor(table: string): string {
        return (
            ({ books: 'book-outline', sessions: 'time-outline', configs: 'settings-outline' } as Record<string, string>)[table]
            ?? 'database'
        );
    }
}