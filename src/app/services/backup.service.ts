import { inject, Injectable } from '@angular/core';
import { Subject } from 'rxjs';
import { SupabaseService } from './supabase.service';
import { SQLiteDBConnection } from '@capacitor-community/sqlite';
import { TableSyncState } from '../models/backup.model';

const BATCH_SIZE = 50;

interface TableConfig {
    label: string;
    conflictCol: string;
    columnMap?: Record<string, string>;
}

const TABLE_CONFIG: Record<string, TableConfig> = {
    books: { label: 'Books', conflictCol: 'id' },
    sessions: {
        label: 'Sessions',
        conflictCol: 'id',
        columnMap: {
            book_id: 'book_id',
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

    /**
     * Ambil jumlah data per tabel dari Supabase.
     * Ditampilkan di UI sebelum user konfirmasi restore.
     * Pakai `count: 'exact'` agar tidak fetch seluruh data — cukup angkanya saja.
     */
    async getServerCounts(): Promise<{ books: number; sessions: number; configs: number }> {
        const userId = await this.resolveUserId();

        const [books, sessions, configs] = await Promise.all([
            this.supabase.client
                .from('books')
                .select('*', { count: 'exact', head: true })
                .eq('user_id', userId),
            this.supabase.client
                .from('sessions')
                .select('*', { count: 'exact', head: true })
                .eq('user_id', userId),
            this.supabase.client
                .from('configs')
                .select('*', { count: 'exact', head: true })
                .eq('user_id', userId),
        ]);

        if (books.error) throw new Error(`Gagal cek server: ${books.error.message}`);
        if (sessions.error) throw new Error(`Gagal cek server: ${sessions.error.message}`);
        if (configs.error) throw new Error(`Gagal cek server: ${configs.error.message}`);

        return {
            books: books.count ?? 0,
            sessions: sessions.count ?? 0,
            configs: configs.count ?? 0,
        };
    }

    // ─── BACKUP: SQLite → Supabase ────────────────────────────────────────────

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
        const localIdCol = table === 'configs' ? 'key' : 'id';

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

            // Pakai rows (data lokal) bukan batch (sudah di-sanitize) untuk ambil id asli
            const ids = rows.slice(i, i + BATCH_SIZE).map((r: any) => r[localIdCol]);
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

    // Hanya kolom yang benar-benar INTEGER — id sudah UUID (TEXT), tidak masuk sini
    private readonly INTEGER_COLS: Record<string, string[]> = {
        books: ['pages', 'last_read_page', 'seconds_read', 'active'],
        sessions: ['from_page', 'to_page', 'seconds_read', 'target_seconds'],
        configs: [],
    };

    private sanitizeRow(
        row: Record<string, any>,
        table: string,
    ): Record<string, any> {
        const intCols = new Set(this.INTEGER_COLS[table] ?? []);
        const colMap = TABLE_CONFIG[table].columnMap ?? {};
        const sanitized: Record<string, any> = {};

        for (const [col, val] of Object.entries(row)) {
            const targetCol = colMap[col] ?? col;
            sanitized[targetCol] = intCols.has(col) && val !== null && val !== undefined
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

    // ─── RESTORE: Supabase → SQLite ──────────────────────────────────────────

    async restoreAll() {
        const userId = await this.resolveUserId();
        // Urutan penting: books dulu sebelum sessions (foreign key)
        for (const table of Object.keys(TABLE_CONFIG)) {
            await this.restoreTable(table, userId);
        }
    }

    private async restoreTable(table: string, userId: string) {
        const cfg = TABLE_CONFIG[table];

        // Fetch data dulu sebelum emit apapun —
        // agar total yang di-emit ke UI langsung benar dari awal,
        // tidak overwrite total yang sudah ditampilkan dari getServerCounts()
        const { data, error } = await this.supabase.client
            .from(table)
            .select('*')
            .eq('user_id', userId);

        const state: TableSyncState = {
            table,
            label: cfg.label,
            icon: this.iconFor(table),
            total: data?.length ?? 0,
            synced: 0,
            status: 'running',
        };
        this.progress$.next({ ...state });

        if (error) {
            this.progress$.next({ ...state, status: 'error', errorMsg: error.message });
            throw new Error(`Restore failed ${cfg.label}: ${error.message}`);
        }

        const rows: any[] = data ?? [];

        if (rows.length === 0) {
            this.progress$.next({ ...state, status: 'done' });
            return;
        }

        await this.db.run(`DELETE FROM ${table}`);
        const allowedCols = await this.getTableColumns(table);

        for (let i = 0; i < rows.length; i += BATCH_SIZE) {
            const batch = rows
                .slice(i, i + BATCH_SIZE)
                .map(row => this.reverseMapRow(row, table));

            for (const row of batch) {
                const cols = Object.keys(row).filter(c => allowedCols.includes(c));
                const vals = cols.map(c => row[c]);
                const ph = cols.map(() => '?').join(', ');
                const colStr = cols.join(', ');
                await this.db.run(
                    `INSERT OR REPLACE INTO ${table} (${colStr}) VALUES (${ph})`,
                    vals,
                );
            }

            state.synced = Math.min(i + BATCH_SIZE, rows.length);
            this.progress$.next({ ...state });
        }

        await this.db.run(`UPDATE ${table} SET synced_at = datetime('now')`);
        this.progress$.next({ ...state, synced: rows.length, status: 'done' });
    }

    private reverseMapRow(row: Record<string, any>, table: string): Record<string, any> {
        const colMap = TABLE_CONFIG[table].columnMap ?? {};
        const reverseMap = Object.fromEntries(
            Object.entries(colMap).map(([local, remote]) => [remote, local])
        );
        const result: Record<string, any> = {};
        for (const [col, val] of Object.entries(row)) {
            if (col === 'user_id') continue;
            result[reverseMap[col] ?? col] = val;
        }
        return result;
    }

    async getTableColumns(table: string): Promise<string[]> {
        const result = await this.db.query(`PRAGMA table_info(${table})`);
        return result.values?.map(x => x.name) ?? [];
    }
}