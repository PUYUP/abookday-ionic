import { inject, Injectable } from '@angular/core';
import { Subject } from 'rxjs';
import { SupabaseService } from './supabase.service';
import { CoverDbService } from './cover-db.service';
import { SQLiteDBConnection } from '@capacitor-community/sqlite';
import { TableSyncState } from '../models/backup.model';

const BATCH_SIZE = 50;
const COVER_BUCKET = 'book-covers';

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
        columnMap: { book_id: 'book_id' },
    },
    configs: { label: 'Configs', conflictCol: 'user_id,key' },
    hashtags: { label: 'Hashtags', conflictCol: 'id' },
    book_hashtags: { label: 'Book Hashtags', conflictCol: 'book_id,hashtag_id' },
};

@Injectable({ providedIn: 'root' })
export class BackupService {

    supabase = inject(SupabaseService);
    coverDb = inject(CoverDbService);
    readonly progress$ = new Subject<TableSyncState>();

    private db!: SQLiteDBConnection;

    setDatabase(db: SQLiteDBConnection): void {
        this.db = db;
    }

    // ─── Counts ───────────────────────────────────────────────────────────────

    async getUnsyncedCounts() {
        const [books, sessions, configs, hashtags, book_hashtags] = await Promise.all([
            this.db.query(`SELECT COUNT(*) as c FROM books WHERE synced_at IS NULL`),
            this.db.query(`SELECT COUNT(*) as c FROM sessions WHERE synced_at IS NULL`),
            this.db.query(`SELECT COUNT(*) as c FROM configs WHERE synced_at IS NULL`),
            this.db.query(`SELECT COUNT(*) as c FROM hashtags WHERE synced_at IS NULL`),
            this.db.query(`SELECT COUNT(*) as c FROM book_hashtags WHERE synced_at IS NULL`),
        ]);
        return {
            books: books.values?.[0]?.c ?? 0,
            sessions: sessions.values?.[0]?.c ?? 0,
            configs: configs.values?.[0]?.c ?? 0,
            hashtags: hashtags.values?.[0]?.c ?? 0,
            book_hashtags: book_hashtags.values?.[0]?.c ?? 0,
        };
    }

    /**
     * Ambil jumlah data per tabel dari Supabase.
     * Pakai count: 'exact' + head: true — HTTP HEAD request, tidak fetch data.
     */
    async getServerCounts() {
        const userId = await this.resolveUserId();

        const [books, sessions, configs, hashtags, book_hashtags] = await Promise.all([
            this.supabase.client.from('books').select('*', { count: 'exact', head: true }).eq('user_id', userId),
            this.supabase.client.from('sessions').select('*', { count: 'exact', head: true }).eq('user_id', userId),
            this.supabase.client.from('configs').select('*', { count: 'exact', head: true }).eq('user_id', userId),
            this.supabase.client.from('hashtags').select('*', { count: 'exact', head: true }).eq('user_id', userId),
            this.supabase.client.from('book_hashtags').select('*', { count: 'exact', head: true }).eq('user_id', userId),
        ]);

        for (const res of [books, sessions, configs, hashtags, book_hashtags]) {
            if (res.error) throw new Error(`Gagal cek server: ${res.error.message}`);
        }

        return {
            books: books.count ?? 0,
            sessions: sessions.count ?? 0,
            configs: configs.count ?? 0,
            hashtags: hashtags.count ?? 0,
            book_hashtags: book_hashtags.count ?? 0,
        };
    }

    // ─── BACKUP: SQLite → Supabase ────────────────────────────────────────────

    async syncAll() {
        const userId = await this.resolveUserId();
        // Urutan penting: hashtags dulu sebelum book_hashtags (foreign key)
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

        const result = await this.db.query(`SELECT * FROM ${table} WHERE synced_at IS NULL`);
        const rows: any[] = result.values ?? [];
        const total = rows.length;

        const state: TableSyncState = {
            table, label: cfg.label, icon: this.iconFor(table), total, synced: 0, status: 'running',
        };
        this.progress$.next({ ...state });

        if (total === 0) {
            this.progress$.next({ ...state, status: 'done' });
            return;
        }

        for (let i = 0; i < rows.length; i += BATCH_SIZE) {
            const slice = rows.slice(i, i + BATCH_SIZE);

            // Books: upload cover ke Storage dulu, ganti field cover dengan public URL
            const batch = table === 'books'
                ? await Promise.all(slice.map(row => this.sanitizeBookRow(row, userId)))
                : slice.map(row => this.sanitizeRow({ ...row, user_id: userId }, table));

            const { error, status, statusText } = await this.supabase.client
                .from(table)
                .upsert(batch, { onConflict: cfg.conflictCol, ignoreDuplicates: false });

            if (error) {

                console.error(`[BackupService] Error syncing ${table}:`, {
                    status,
                    statusText,
                    error,
                    payload: JSON.stringify(batch[0], null, 2)
                });
                this.progress$.next({ ...state, status: 'error', errorMsg: error.message });
                throw new Error(`Sync failed ${cfg.label}: ${error.message}`);
            }

            const ids = slice.map((r: any) => r[localIdCol]);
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

    /**
     * Sanitize row buku + upload cover ke Supabase Storage.
     *
     * cover = null              → skip
     * cover = "http..."         → sudah URL (pernah di-backup), tidak re-upload
     * cover = "<idb-key>"       → ambil blob dari IDB, upload ke Storage, simpan URL
     *
     * Hasil di Supabase:
     *   cover     = public URL  (untuk restore ke device lain)
     *   cover_url = public URL  (fallback saat IDB kosong)
     */
    private async sanitizeBookRow(row: Record<string, any>, userId: string): Promise<Record<string, any>> {
        const sanitized = this.sanitizeRow({ ...row, user_id: userId }, 'books');
        const coverId = row['cover'];

        if (!coverId) {
            sanitized['cover'] = null;
            sanitized['cover_url'] = null;
            return sanitized;
        }

        // Sudah URL — cover sudah pernah di-backup, tidak perlu re-upload
        if (typeof coverId === 'string' && coverId.startsWith('http')) {
            sanitized['cover_url'] = coverId;
            return sanitized;
        }

        try {
            const blob = await this.coverDb.getCover(coverId);
            if (!blob) {
                sanitized['cover'] = null;
                sanitized['cover_url'] = null;
                return sanitized;
            }

            const ext = blob.type.includes('png') ? 'png' : 'jpg';
            const path = `covers/${userId}/${row['id']}.${ext}`;

            const { error } = await this.supabase.client.storage
                .from(COVER_BUCKET)
                .upload(path, blob, { upsert: true, contentType: blob.type });

            if (error) throw error;

            const { data } = this.supabase.client.storage
                .from(COVER_BUCKET)
                .getPublicUrl(path);

            sanitized['cover'] = data.publicUrl;
            sanitized['cover_url'] = data.publicUrl;
        } catch (e: any) {
            console.warn(`[BackupService] Cover upload gagal untuk book ${row['id']}:`, e.message);
            sanitized['cover'] = null;
            sanitized['cover_url'] = null;
        }

        return sanitized;
    }

    // ─── RESTORE: Supabase → SQLite ──────────────────────────────────────────

    async restoreAll() {
        const userId = await this.resolveUserId();
        // Urutan penting: books & hashtags dulu sebelum book_hashtags (foreign key)
        for (const table of Object.keys(TABLE_CONFIG)) {
            await this.restoreTable(table, userId);
        }
    }

    private async restoreTable(table: string, userId: string) {
        const cfg = TABLE_CONFIG[table];

        // Fetch data dulu sebelum emit — total langsung benar dari awal
        const { data, error } = await this.supabase.client
            .from(table)
            .select('*')
            .eq('user_id', userId);

        const state: TableSyncState = {
            table, label: cfg.label, icon: this.iconFor(table),
            total: data?.length ?? 0, synced: 0, status: 'running',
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
            const slice = rows.slice(i, i + BATCH_SIZE);

            // Books: download cover dari Storage ke IDB, ganti cover dengan IDB key
            const batch = table === 'books'
                ? await Promise.all(slice.map(row => this.restoreBookRow(row)))
                : slice.map(row => this.reverseMapRow(row, table));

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

    /**
     * Restore row buku + download cover dari Supabase Storage ke IDB.
     *
     * cover di server = public URL
     *   → fetch blob
     *   → saveCover(bookId, blob)   IDB key = book.id supaya konsisten
     *   → cover di SQLite = IDB key
     *   → cover_url di SQLite = URL asli (fallback jika IDB dihapus)
     *
     * Jika download gagal (offline / URL expired):
     *   → cover = URL langsung (UI bisa render <img src="url">)
     *   → cover_url = URL
     */
    private async restoreBookRow(row: Record<string, any>): Promise<Record<string, any>> {
        const mapped = this.reverseMapRow(row, 'books');
        const cover_url = row['cover'];   // ambil dari data server, bukan mapped

        if (!cover_url || !cover_url.startsWith('http')) {
            return mapped;
        }

        // Selalu simpan URL asli sebagai fallback permanen
        mapped['cover_url'] = cover_url;

        try {
            const blob = await fetch(cover_url).then(r => r.blob());
            const idbKey = row['id'];   // UUID book sebagai IDB key
            await this.coverDb.saveCover(idbKey, blob);
            mapped['cover'] = idbKey;  // lokal pakai IDB key
        } catch (e: any) {
            console.warn(`[BackupService] Cover download gagal untuk book ${row['id']}:`, e.message);
            // Fallback: simpan URL langsung — lazy re-download akan coba lagi nanti
            mapped['cover'] = cover_url;
        }

        return mapped;
    }

    // ─── Helpers ─────────────────────────────────────────────────────────────

    private readonly INTEGER_COLS: Record<string, string[]> = {
        books: ['pages', 'last_read_page', 'seconds_read', 'active'],
        sessions: ['from_page', 'to_page', 'seconds_read', 'target_seconds'],
        configs: [],
        hashtags: [],
        book_hashtags: [],
    };

    private sanitizeRow(row: Record<string, any>, table: string): Record<string, any> {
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

    private iconFor(table: string): string {
        return (
            ({
                books: 'book-outline',
                sessions: 'time-outline',
                configs: 'settings-outline',
                hashtags: 'pricetag-outline',
                book_hashtags: 'pricetags-outline',
            } as Record<string, string>)[table]
            ?? 'database'
        );
    }
}