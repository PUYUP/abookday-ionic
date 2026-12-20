import { inject, Injectable } from '@angular/core';
import { Subject } from 'rxjs';
import { SupabaseService } from './supabase.service';
import { CoverDbService } from './cover-db.service';
import { SQLiteDBConnection } from '@capacitor-community/sqlite';
import { DataCounts, TableSyncState } from '../models/backup.model';
import { Network } from '@capacitor/network';
import { SyncedTable } from '../db/deletions';
import { downloadCover, getCoverUrl, isPrivateCoverUrl, PRIVATE_COVER_BUCKET, PUBLIC_COVER_BUCKET } from '../utils/cover-storage';

const BATCH_SIZE = 50;
const PAGE_SIZE = 500;
const HAS_BOOK = `book_id IN (SELECT id FROM books)`;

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
    notes: { label: 'Thoughts', conflictCol: 'id' },
};

/** The notes table is newer than the others: the server may not have it, or still its first version. */
const OPTIONAL_TABLES = ['notes'];

function isMissingTable(table: string, error: { code?: string } | null): boolean {
    return !!error && OPTIONAL_TABLES.includes(table) && ['PGRST205', '42P01', '23502'].includes(error.code ?? '');
}

@Injectable({ providedIn: 'root' })
export class BackupService {

    supabase = inject(SupabaseService);
    coverDb = inject(CoverDbService);
    readonly progress$ = new Subject<TableSyncState>();

    private db!: SQLiteDBConnection;

    // Sync and restore run one at a time
    private lastRun: Promise<unknown> = Promise.resolve();
    private waitingSync: Promise<void> | null = null;

    setDatabase(db: SQLiteDBConnection): void {
        this.db = db;
    }

    // ─── Counts ───────────────────────────────────────────────────────────────

    async getUnsyncedCounts(): Promise<DataCounts> {
        const counts: Record<string, number> = {};
        for (const table of Object.keys(TABLE_CONFIG)) {
            const result = await this.db.query(
                `SELECT COUNT(*) as c FROM ${table} WHERE synced_at IS NULL ${this.sendable(table)}`
            );
            counts[table] = result.values?.[0]?.c ?? 0;
        }
        return counts;
    }

    /**
     * Ambil jumlah data per tabel dari Supabase.
     * Pakai count: 'exact' + head: true — HTTP HEAD request, tidak fetch data.
     */
    async getServerCounts(): Promise<DataCounts> {
        const userId = await this.resolveUserId();
        const entries = await Promise.all(Object.keys(TABLE_CONFIG).map(async (table) => {
            const { count, error } = await this.supabase.client
                .from(table).select('*', { count: 'exact', head: true }).eq('user_id', userId);
            // a HEAD response has no body, so the reason of an error is unknown here
            if (error && !OPTIONAL_TABLES.includes(table)) throw new Error(`Gagal cek server: ${error.message}`);
            return [table, count ?? 0] as const;
        }));
        return Object.fromEntries(entries);
    }

    /** Rows without a book (left by older versions) are never sent */
    private sendable(table: string): string {
        if (table === 'sessions') return `AND ${HAS_BOOK}`;
        if (table === 'notes') return `AND session_id IN (SELECT id FROM sessions WHERE ${HAS_BOOK})`;
        return '';
    }

    // ─── BACKUP: SQLite → Supabase ────────────────────────────────────────────

    syncAll(): Promise<void> {
        // A sync that has not started yet will pick up the newest changes too
        this.waitingSync ??= this.runExclusive(async () => {
            this.waitingSync = null;
            const userId = await this.resolveUserId();
            await this.pushDeletions(userId);
            // Urutan penting: hashtags dulu sebelum book_hashtags (foreign key)
            for (const table of Object.keys(TABLE_CONFIG)) {
                await this.syncTable(table, userId);
            }
        });
        return this.waitingSync;
    }

    /** Background sync: does nothing when offline or logged out, and never throws. */
    async autoSync(): Promise<void> {
        try {
            const { connected } = await Network.getStatus();
            if (!connected || !(await this.supabase.getSession())) return;
            await this.syncAll();
        } catch (e) {
            console.warn('[BackupService] Auto sync failed:', e);
        }
    }

    private runExclusive<T>(task: () => Promise<T>): Promise<T> {
        const run = this.lastRun.then(task);
        this.lastRun = run.catch(() => undefined);
        return run;
    }

    /** Send deletions, children before parents. They stay recorded until the server confirms. */
    private async pushDeletions(userId: string) {
        const order: { table: SyncedTable; children: [SyncedTable, string][] }[] = [
            { table: 'book_hashtags', children: [] },
            { table: 'notes', children: [] },
            { table: 'sessions', children: [['notes', 'session_id']] },
            { table: 'hashtags', children: [['book_hashtags', 'hashtag_id']] },
            { table: 'books', children: [['sessions', 'book_id'], ['book_hashtags', 'book_id']] },
        ];
        const result = await this.db.query(`SELECT table_name, row_id FROM deletions`);
        const rows: { table_name: string; row_id: string }[] = result.values ?? [];

        for (const { table, children } of order) {
            const allIds = rows.filter(r => r.table_name === table).map(r => r.row_id);

            for (let i = 0; i < allIds.length; i += BATCH_SIZE) {
                const ids = allIds.slice(i, i + BATCH_SIZE);
                for (const [target, column] of [...children, [table, 'id'] as const]) {
                    const { error } = await this.supabase.client
                        .from(target).delete().in(column, ids).eq('user_id', userId);
                    if (error && !isMissingTable(target, error)) {
                        this.emit(table, { total: allIds.length, status: 'error', errorMsg: error.message });
                        throw new Error(`Delete failed ${target}: ${error.message}`);
                    }
                }
                await this.db.run(
                    `DELETE FROM deletions WHERE table_name = ? AND row_id IN (${ids.map(() => '?').join(',')})`,
                    [table, ...ids]
                );
            }
        }
    }

    private emit(table: string, state: Partial<TableSyncState>) {
        this.progress$.next({
            table, label: TABLE_CONFIG[table].label, icon: this.iconFor(table),
            total: 0, synced: 0, status: 'running', ...state,
        });
    }

    private async resolveUserId(): Promise<string> {
        const user = await this.supabase.getUser();
        if (!user?.id) throw new Error('User belum login. Tidak bisa sync.');
        return user.id;
    }

    private async syncTable(table: string, userId: string) {
        const cfg = TABLE_CONFIG[table];

        const result = await this.db.query(`SELECT * FROM ${table} WHERE synced_at IS NULL ${this.sendable(table)}`);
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

            const prepared = table === 'books'
                ? await Promise.all(slice.map(row => this.prepareBookRow(row, userId)))
                : slice.map(row => ({ row: this.sanitizeRow({ ...row, user_id: userId }, table), complete: true }));

            // Rows without a cover column go separately, or the upsert would set their covers to null
            const batches = [
                prepared.filter(p => 'cover' in p.row || table !== 'books'),
                prepared.filter(p => !('cover' in p.row) && table === 'books'),
            ].map(group => group.map(p => p.row)).filter(batch => batch.length > 0);

            for (const batch of batches) {
                const { error, status, statusText } = await this.supabase.client
                    .from(table)
                    .upsert(batch, { onConflict: cfg.conflictCol, ignoreDuplicates: false });

                if (isMissingTable(table, error)) {
                    this.progress$.next({ ...state, status: 'error', errorMsg: 'Not available on the server yet. Your thoughts are safe on this device.' });
                    return;
                }
                if (error) {
                    console.error(`[BackupService] Error syncing ${table}:`, { status, statusText, error });
                    this.progress$.next({ ...state, status: 'error', errorMsg: error.message });
                    throw new Error(`Sync failed ${cfg.label}: ${error.message}`);
                }
            }

            await this.markSynced(table, slice.filter((_, index) => prepared[index].complete));

            state.synced = Math.min(i + BATCH_SIZE, total);
            this.progress$.next({ ...state });
        }

        this.progress$.next({ ...state, synced: total, status: 'done' });
    }

    /** Mark rows as synced, except those edited while they were being sent. */
    private async markSynced(table: string, sentRows: any[]) {
        if (sentRows.length === 0) return;

        const idCol = table === 'configs' ? 'key' : 'id';
        const placeholders = (rows: any[]) => rows.map(() => '?').join(',');
        // cover_url is filled in by the sync itself
        const fingerprint = (row: any) => JSON.stringify({ ...row, cover_url: null });

        const result = await this.db.query(
            `SELECT * FROM ${table} WHERE ${idCol} IN (${placeholders(sentRows)})`,
            sentRows.map(row => row[idCol])
        );
        const current = new Map((result.values ?? []).map((row: any) => [row[idCol], fingerprint(row)]));
        const unchanged = sentRows.filter(row => current.get(row[idCol]) === fingerprint(row));
        if (unchanged.length === 0) return;

        await this.db.run(
            `UPDATE ${table} SET synced_at = datetime('now') WHERE ${idCol} IN (${placeholders(unchanged)})`,
            unchanged.map(row => row[idCol])
        );
    }

    /**
     * Siapkan row buku untuk server. Cover hanya di-upload jika belum pernah,
     * atau jika buku berpindah antara publik dan privat (beda bucket).
     *
     * cover     = null / "http..." / key blob di IDB
     * cover_url = lokasi di Storage; terisi berarti cover ini sudah di-upload
     *
     * Jika cover tidak bisa dikirim, kolom cover dihilangkan dari row supaya
     * cover yang sudah ada di server tidak tertimpa null. `complete: false`
     * berarti buku perlu dikirim lagi di sync berikutnya.
     */
    private async prepareBookRow(
        row: Record<string, any>, userId: string
    ): Promise<{ row: Record<string, any>; complete: boolean }> {
        const sanitized = this.sanitizeRow({ ...row, user_id: userId }, 'books');
        const withCover = (url: string | null) =>
            ({ row: { ...sanitized, cover: url, cover_url: url }, complete: true });

        const coverId = row['cover'];
        if (!coverId) return withCover(null);

        // cover holds the URL itself when it could not be downloaded during a restore
        const isUrl = String(coverId).startsWith('http');
        const uploadedUrl: string | null = isUrl ? coverId : row['cover_url'];
        const isPrivate = Number(row['private']) === 1;
        if (uploadedUrl && isPrivateCoverUrl(uploadedUrl) === isPrivate) return withCover(uploadedUrl);

        const { cover, cover_url, ...withoutCover } = sanitized;
        try {
            const client = this.supabase.client;
            const localId = isUrl ? row['id'] : coverId;
            let blob = await this.coverDb.getCover(localId);
            if (!blob) {
                if (!uploadedUrl) return { row: withoutCover, complete: true };
                blob = await downloadCover(client, uploadedUrl);
                await this.coverDb.saveCover(localId, blob);
            }

            const [bucket, otherBucket] = isPrivate
                ? [PRIVATE_COVER_BUCKET, PUBLIC_COVER_BUCKET]
                : [PUBLIC_COVER_BUCKET, PRIVATE_COVER_BUCKET];
            const path = `covers/${userId}/${row['id']}`;
            const file = `${path}.${blob.type.includes('png') ? 'png' : 'jpg'}`;

            const { error } = await client.storage.from(bucket)
                .upload(file, blob, { upsert: true, contentType: blob.type });
            if (error) throw error;

            // Before saving the new URL, so a failed removal is tried again next time
            const { error: removeError } = await client.storage.from(otherBucket)
                .remove([`${path}.png`, `${path}.jpg`]);
            if (removeError) throw removeError;

            // The path stays the same per book, so the version keeps caches from serving the old cover
            const url = getCoverUrl(client, bucket, file, localId);
            await this.db.run(
                `UPDATE books SET cover = ?, cover_url = ? WHERE id = ? AND cover = ?`,
                [localId, url, row['id'], coverId]
            );
            return withCover(url);
        } catch (e: any) {
            console.warn(`[BackupService] Cover upload gagal untuk book ${row['id']}:`, e.message);
            return { row: withoutCover, complete: false };
        }
    }

    // ─── RESTORE: Supabase → SQLite ──────────────────────────────────────────

    /**
     * Ganti data lokal dengan data server. Semua data diambil dulu, lalu ditulis
     * dalam satu transaksi: jika ada yang gagal, data lokal tidak berubah.
     */
    restoreAll(): Promise<void> {
        return this.runExclusive(async () => {
            const userId = await this.resolveUserId();
            const tables = Object.keys(TABLE_CONFIG);
            const remote: Record<string, any[]> = {};
            const missing: string[] = [];
            let active = tables[0];

            try {
                for (active of tables) {
                    this.emit(active, {});
                    const rows = await this.fetchAllRows(active, userId);
                    if (!rows) missing.push(active);
                    remote[active] = rows ?? [];
                    this.emit(active, { total: remote[active].length });
                }

                const isEmpty = tables.every(table => remote[table].length === 0);
                if (!isEmpty) {
                    this.removeBrokenReferences(remote);
                    active = 'books';
                    remote['books'] = await this.restoreCovers(remote['books']);
                    await this.replaceLocalData(remote, missing);
                }
            } catch (e: any) {
                this.emit(active, { total: remote[active]?.length ?? 0, status: 'error', errorMsg: e.message });
                throw new Error(`Restore failed ${TABLE_CONFIG[active].label}: ${e.message}`);
            }

            for (const table of tables) {
                const total = remote[table].length;
                this.emit(table, { total, synced: total, status: 'done' });
            }
        });
    }

    /** The server limits rows per response, so keep asking until nothing is left. null: no such table. */
    private async fetchAllRows(table: string, userId: string): Promise<any[] | null> {
        const rows: any[] = [];
        while (true) {
            const { data, error } = await this.supabase.client
                .from(table)
                .select('*')
                .eq('user_id', userId)
                .order(table === 'configs' ? 'key' : 'id')
                .range(rows.length, rows.length + PAGE_SIZE - 1);
            if (isMissingTable(table, error)) return null;
            if (error) throw new Error(error.message);
            if (!data?.length) return rows;
            rows.push(...data);
        }
    }

    /** Drop rows that point to missing books or hashtags; one would fail the whole restore. */
    private removeBrokenReferences(remote: Record<string, any[]>) {
        // slug is unique locally, but two devices may have created the same hashtag
        const idBySlug = new Map<string, string>(remote['hashtags'].map(h => [h.slug, h.id]));
        const keptId = new Map<string, string>(remote['hashtags'].map(h => [h.id, idBySlug.get(h.slug)!]));
        const bookIds = new Set(remote['books'].map(b => b.id));

        remote['hashtags'] = remote['hashtags'].filter(h => keptId.get(h.id) === h.id);
        remote['sessions'] = remote['sessions'].filter(s => bookIds.has(s.book_id));
        remote['notes'] = this.attachNotes(remote['notes'], remote['sessions']);
        remote['book_hashtags'] = remote['book_hashtags']
            .filter(link => bookIds.has(link.book_id) && keptId.has(link.hashtag_id))
            .map(link => ({ ...link, hashtag_id: keptId.get(link.hashtag_id) }));
    }

    /** Notes from before they belonged to a session only know their book: use its latest session. */
    private attachNotes(notes: any[], sessions: any[]): any[] {
        const ids = new Set(sessions.map(s => s.id));
        const latest = new Map<string, any>();
        for (const session of sessions) {
            const current = latest.get(session.book_id);
            if (!current || session.start_time > current.start_time) latest.set(session.book_id, session);
        }
        return notes
            .map(note => ids.has(note.session_id) ? note : { ...note, session_id: latest.get(note.book_id)?.id })
            .filter(note => note.session_id)
            // quotes were a separate kind in the first version
            .map(note => note.kind === 'quote' && !/^[“"]/.test(note.text) ? { ...note, text: `“${note.text}”` } : note);
    }

    private async restoreCovers(books: any[]): Promise<any[]> {
        const restored: any[] = [];
        for (let i = 0; i < books.length; i += BATCH_SIZE) {
            const slice = books.slice(i, i + BATCH_SIZE);
            restored.push(...await Promise.all(slice.map(row => this.restoreBookRow(row))));
            this.emit('books', { total: books.length, synced: restored.length });
        }
        return restored;
    }

    private async replaceLocalData(remote: Record<string, any[]>, missing: string[]) {
        const synced_at = new Date().toISOString();
        const deletes = ['book_hashtags', 'sessions', 'hashtags', 'books', 'deletions'];
        // keep the local settings when the server has none
        if (remote['configs'].length > 0) deletes.push('configs');
        // and the local notes when the server cannot store them
        if (!missing.includes('notes')) deletes.push('notes');

        const statements = deletes.map(table => ({ statement: `DELETE FROM ${table}`, values: [] as any[] }));

        for (const table of Object.keys(TABLE_CONFIG)) {
            const columns = await this.getTableColumns(table);
            for (const serverRow of remote[table]) {
                const row: Record<string, any> = { ...this.reverseMapRow(serverRow, table), synced_at };
                const cols = columns.filter(col => row[col] !== undefined);
                statements.push({
                    statement: `INSERT OR REPLACE INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
                    values: cols.map(col => row[col]),
                });
            }
        }

        await this.db.executeSet(statements, true);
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
            const blob = await downloadCover(this.supabase.client, cover_url);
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
        notes: ['page'],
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
                notes: 'chatbox-ellipses-outline',
            } as Record<string, string>)[table]
            ?? 'database'
        );
    }
}