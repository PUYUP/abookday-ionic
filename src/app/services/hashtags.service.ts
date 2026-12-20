import { SQLiteDBConnection } from '@capacitor-community/sqlite';
import { inject, Injectable } from '@angular/core';
import { recordDeletion } from '../db/deletions';
import { Hashtag, HashtagListResponse, HashtagWithCount } from '../models/book.models';

@Injectable()
export class HashtagService {

    private db!: SQLiteDBConnection;

    setDatabase(db: SQLiteDBConnection): void {
        this.db = db;
    }

    // ─── Private Helpers ──────────────────────────────────────────────────────

    private slugify(name: string): string {
        return name.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    }

    private generateId(): string {
        return crypto.randomUUID();
    }

    private async findBySlug(slug: string): Promise<Hashtag | null> {
        const result = await this.db.query(
            `SELECT * FROM hashtags WHERE slug = ? LIMIT 1`,
            [slug]
        );
        return result.values?.[0] ?? null;
    }

    // ─── Input Parser ─────────────────────────────────────────────────────────

    /**
     * Parse raw hashtag input string into clean display names.
     * Strips special chars (except '-'), removes case-insensitive duplicates.
     * "#Sci-Fi #sci-fi, Non-Fiksi" → ["Sci-Fi", "Non-Fiksi"]
     */
    parseHashtagInput(input: string): string[] {
        const seen = new Set<string>();

        return input
            .split(/[#,]/)
            .map(tag => tag.replace(/[^a-zA-Z0-9\s-]/g, '').trim())
            .filter(tag => {
                if (tag.length === 0) return false;
                const slug = tag.toLowerCase();
                if (seen.has(slug)) return false;
                seen.add(slug);
                return true;
            });
    }

    // ─── Hashtag CRUD ─────────────────────────────────────────────────────────

    /**
     * Get or create a hashtag by name.
     * Returns the existing hashtag if slug matches, otherwise inserts a new one.
     */
    async upsertHashtag(name: string): Promise<Hashtag> {
        const slug = this.slugify(name);
        const existing = await this.findBySlug(slug);

        if (existing) return existing;

        const id = this.generateId();
        const now = new Date().toISOString();

        await this.db.run(
            `INSERT INTO hashtags (id, name, slug, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?)`,
            [id, name.trim(), slug, now, now]
        );

        return (await this.findBySlug(slug))!;
    }

    /**
     * Update hashtag name (and re-slugify).
     * Throws if slug already taken by another hashtag.
     */
    async updateHashtag(id: string, name: string): Promise<Hashtag | null> {
        const slug = this.slugify(name);
        const conflict = await this.findBySlug(slug);

        if (conflict && conflict.id !== id) {
            throw new Error(`Hashtag "${name}" already exists.`);
        }

        const now = new Date().toISOString();
        await this.db.run(
            `UPDATE hashtags SET name = ?, slug = ?, updated_at = ?, synced_at = NULL WHERE id = ?`,
            [name.trim(), slug, now, id]
        );

        const result = await this.db.query(
            `SELECT * FROM hashtags WHERE id = ? LIMIT 1`,
            [id]
        );

        return result.values?.[0] ?? null;
    }

    /**
     * Delete hashtag by id.
     * Cascade will remove related book_hashtags rows automatically.
     */
    async deleteHashtag(id: string): Promise<void> {
        await this.db.executeSet([
            { statement: `DELETE FROM hashtags WHERE id = ?`, values: [id] },
            recordDeletion('hashtags', id),
        ]);
    }

    /**
     * Get all hashtags with book count.
     */
    async getAllHashtags(
        limit: number = 20,
        offset: number = 0,
        orderBy: 'name' | 'book_count' = 'name',
        orderDir: 'ASC' | 'DESC' = 'ASC'
    ): Promise<HashtagListResponse> {
        const result = await this.db.query(
            `
            SELECT h.*, COUNT(bh.book_id) AS book_count
            FROM hashtags h
            LEFT JOIN book_hashtags bh ON bh.hashtag_id = h.id
            GROUP BY h.id
            ORDER BY ${orderBy} ${orderDir}
            LIMIT ? OFFSET ?
            `,
            [limit, offset]
        );

        const results: HashtagWithCount[] = result.values ?? [];

        return {
            results,
            limit,
            offset,
            count: results.length,
            hasMore: results.length === limit,
        };
    }

    // ─── Book ↔ Hashtag Relations ─────────────────────────────────────────────

    /**
     * Attach a hashtag to a book (no-op if already linked).
     */
    async attachHashtagToBook(bookId: string, hashtagId: string): Promise<void> {
        const id = this.generateId();
        const now = new Date().toISOString();

        await this.db.run(
            `INSERT OR IGNORE INTO book_hashtags (id, book_id, hashtag_id, created_at)
             VALUES (?, ?, ?, ?)`,
            [id, bookId, hashtagId, now]
        );
    }

    /**
     * Detach a hashtag from a book.
     */
    async detachHashtagFromBook(bookId: string, hashtagId: string): Promise<void> {
        await this.db.executeSet([
            {
                statement: `INSERT OR REPLACE INTO deletions (table_name, row_id)
                    SELECT 'book_hashtags', id FROM book_hashtags WHERE book_id = ? AND hashtag_id = ?`,
                values: [bookId, hashtagId],
            },
            {
                statement: `DELETE FROM book_hashtags WHERE book_id = ? AND hashtag_id = ?`,
                values: [bookId, hashtagId],
            },
        ]);
    }

    /**
     * Sync hashtags for a book from raw input string.
     * "#Sci-Fi, #roman, thriller"
     *
     * - Parses & deduplicates input
     * - Upserts each tag (create if not exists)
     * - Attaches new ones, detaches removed ones
     */
    async syncBookHashtags(bookId: string, rawInput: string): Promise<Hashtag[]> {
        const names = this.parseHashtagInput(rawInput);

        // Sequential — hindari parallel db.run() yang nested transaction
        const upserted: Hashtag[] = [];
        for (const name of names) {
            const hashtag = await this.upsertHashtag(name);
            upserted.push(hashtag);
        }

        const current = await this.getHashtagsByBookId(bookId);
        const currentIds = new Set(current.map(h => h.id));
        const newIds = new Set(upserted.map(h => h.id));

        const toAttach = upserted.filter(h => !currentIds.has(h.id));
        for (const h of toAttach) {
            await this.attachHashtagToBook(bookId, h.id);
        }

        const toDetach = current.filter(h => !newIds.has(h.id));
        for (const h of toDetach) {
            await this.detachHashtagFromBook(bookId, h.id);
        }

        return upserted;
    }

    /**
     * Get all hashtags for a specific book.
     */
    async getHashtagsByBookId(bookId: string): Promise<Hashtag[]> {
        const result = await this.db.query(
            `SELECT h.*
             FROM hashtags h
             INNER JOIN book_hashtags bh ON bh.hashtag_id = h.id
             WHERE bh.book_id = ?
             ORDER BY h.name ASC`,
            [bookId]
        );
        return result.values ?? [];
    }

    /**
     * Get book count for a specific hashtag.
     */
    async getHashtagBookCount(hashtagId: string): Promise<number> {
        const result = await this.db.query(
            `SELECT COUNT(*) as total FROM book_hashtags WHERE hashtag_id = ?`,
            [hashtagId]
        );
        return result.values?.[0]?.total ?? 0;
    }
}