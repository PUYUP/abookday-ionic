import { SQLiteDBConnection } from '@capacitor-community/sqlite';
import { inject, Injectable } from '@angular/core';
import { Book, Session } from '../db/models/book.model';
import { BehaviorSubject, Observable } from 'rxjs';
import { CoverDbService } from './cover-db.service';
import { SessionListFilter, SessionListResponse, SessionResponse } from '../models/session.model';
import { BookService } from './book.service';

@Injectable()
export class SessionService {

    coverService = inject(CoverDbService);
    bookService = inject(BookService);

    public sessionList: BehaviorSubject<Session[]> = new BehaviorSubject<Session[]>([]);
    private isSessionReady: BehaviorSubject<boolean> = new BehaviorSubject(false);
    private db!: SQLiteDBConnection;

    // Dipanggil oleh StorageService setelah DB siap
    setDatabase(db: SQLiteDBConnection): void {
        this.db = db;
    }

    sessionState(): Observable<boolean> {
        return this.isSessionReady.asObservable();
    }

    fetchSessions(): Observable<Session[]> {
        return this.sessionList.asObservable();
    }

    async getSessions(): Promise<void> {
        await this.loadSessions();
        this.isSessionReady.next(true);
    }

    /**
     * Get session by id
     * 
     * @param id string
     * @returns Promise<Session | null>
     */
    async getSessionById(id: string): Promise<SessionResponse | null> {
        let sessionResult = await this.db.query(
            'SELECT * FROM sessions WHERE id = ?',
            [id]
        );

        if (sessionResult.values && sessionResult.values.length > 0) {
            const session = sessionResult.values[0] as Session;
            const book = await this.bookService.getBookById(session.book_id);
            if (book) {
                sessionResult.values[0] = {
                    ...session,
                    book: book
                } as SessionResponse;
            }
        }

        return sessionResult.values ? sessionResult.values[0] : null;
    }

    /**
     * Get sessions with filter params
     * 
     * @param params SessionList Filter
     * @returns Promise<SessionListResponse>
     */
    async loadSessions(params?: SessionListFilter): Promise<SessionListResponse> {
        const {
            limit = 10,
            offset = 0,
            year,
            month,
            orderBy = 'start_time',
            orderDir = 'DESC',
            ...filters
        } = params || {};

        // Build dynamic WHERE clause for regular fields
        const filterFields = Object.keys(filters) as (keyof typeof filters)[];
        const whereClauses = filterFields.map(field => `${field} = ?`);
        const whereValues: unknown[] = filterFields.map(field => filters[field]);

        // Handle year/month filter via strftime on start_time
        if (year !== undefined) {
            whereClauses.push(`strftime('%Y', start_time) = ?`);
            whereValues.push(String(year).padStart(4, '0'));
        }

        if (month !== undefined) {
            whereClauses.push(`strftime('%m', start_time) = ?`);
            whereValues.push(String(month).padStart(2, '0'));
        }

        // Skip orphans left behind by books deleted before their sessions were cleaned up
        whereClauses.push(`book_id IN (SELECT id FROM books)`);

        const whereSQL = `WHERE ${whereClauses.join(' AND ')}`;

        // Whitelist columns to prevent SQL injection
        const ALLOWED_ORDER_COLUMNS = ['start_time', 'end_time', 'duration', 'createdAt'] as const;
        const ALLOWED_ORDER_DIRS = ['ASC', 'DESC'] as const;
        type OrderColumn = typeof ALLOWED_ORDER_COLUMNS[number];
        type OrderDir = typeof ALLOWED_ORDER_DIRS[number];

        const safeOrderBy: OrderColumn = ALLOWED_ORDER_COLUMNS.includes(orderBy as OrderColumn)
            ? (orderBy as OrderColumn)
            : 'start_time';
        const safeOrderDir: OrderDir = ALLOWED_ORDER_DIRS.includes(orderDir?.toUpperCase() as OrderDir)
            ? (orderDir.toUpperCase() as OrderDir)
            : 'DESC';

        const orderSQL = `ORDER BY ${safeOrderBy} ${safeOrderDir}`;

        const result = await this.db.query(
            `SELECT * FROM sessions ${whereSQL} ${orderSQL} LIMIT ? OFFSET ?;`,
            [...whereValues, limit, offset]
        );

        const countResult = await this.db.query(
            `SELECT COUNT(*) as total FROM sessions ${whereSQL};`,
            whereValues
        );

        const results = (result.values ?? []) as Session[];
        const count = countResult.values?.[0]?.total ?? 0;

        const sessionResults = await Promise.all(results.map(async (session) => {
            const book = await this.bookService.getBookById(session.book_id);
            return {
                ...session,
                book: book
            } as SessionResponse;
        }));

        return {
            results: sessionResults,
            limit,
            offset,
            count,
            hasMore: offset + sessionResults.length < count,
        };
    }

    /**
     * Add session
     * 
     * @param data Session
     * @returns Promise<Session | null>
     */
    async addSession(data: Session): Promise<SessionResponse | null> {
        const { id, book_id, from_page, to_page, seconds_read, target_seconds, start_time, end_time } = data;

        // getting book 
        const bookData = await this.bookService.getBookById(book_id);
        if (!bookData) return null;

        // sessions validation
        const filter: SessionListFilter = {
            book_id: bookData.id,
            limit: 1,
            offset: 0,
            orderBy: 'id',
            orderDir: 'DESC',
        }

        const sessions = await this.loadSessions(filter);
        if (sessions.results.length > 0) {
            // from page must be smaller than to page
            if (from_page >= to_page) {
                throw new Error('From page must be smaller than to page');
            }

            // to page must not exceed book total pages
            if (to_page > bookData.pages) {
                throw new Error('To page must not exceed book total pages');
            }
        }

        const sql = `INSERT INTO sessions (id, book_id, from_page, to_page, seconds_read, target_seconds, start_time, end_time) VALUES (?, ?, ?, ?, ?, ?, ?, ?);`;
        await this.db.run(sql, [id, bookData.id, from_page, to_page, seconds_read, target_seconds, start_time, end_time]);
        let session = await this.getSessionById(id);

        if (session) {
            session = {
                ...session,
                book: bookData,
            } as SessionResponse;

            const totalPages = bookData?.pages || 0;
            const progress = (session.to_page / totalPages) * 100;

            // update book
            const bookUpdated = await this.bookService.updateBookById(session.book.id, {
                last_read_page: session.to_page,
                status: progress >= 100 ? 'finished' : 'reading',
                last_read_date: new Date().toISOString(),
                last_session_id: session.id,
                progress: progress,
                seconds_read: (bookData?.seconds_read ?? 0) + seconds_read,
                synced_at: null, // this must be for backup purpose
            });

            return {
                ...session,
                book: bookUpdated as Book,
            };
        }

        return null;
    }

    /**
     * Update session by id
     * 
     * @param id string
     * @param active number
     * @returns Promise<void>
     */
    async updateSessionById(id: string, updates: Partial<Session>): Promise<SessionResponse | null> {
        // insert synced_at
        updates = {
            ...updates,
            synced_at: null,
        }

        const fields = Object.keys(updates).filter(key => updates[key as keyof typeof updates] !== undefined);

        if (fields.length === 0) return null;

        const setClauses = fields.map(field => `${field} = ?`).join(', ');
        const values = fields.map(field => updates[field as keyof typeof updates]);

        const sql = `UPDATE sessions SET ${setClauses} WHERE id = ?`;
        await this.db.run(sql, [...values, id]);

        const result = await this.db.query(`SELECT book_id FROM sessions WHERE id = ?`, [id]);
        const bookId = result.values?.[0]?.book_id;
        if (bookId) await this.recalculateBookProgress(bookId);

        return this.getSessionById(id);
    }

    /**
     * Delete session by id
     * 
     * @param id string
     * @returns Promise<Book | null> the book with its recalculated progress
     */
    async deleteSessionById(id: string): Promise<Book | null> {
        const result = await this.db.query(`SELECT book_id FROM sessions WHERE id = ?`, [id]);
        const bookId = result.values?.[0]?.book_id;

        await this.db.run(`DELETE FROM sessions WHERE id = ?`, [id]);
        return bookId ? this.recalculateBookProgress(bookId) : null;
    }

    /**
     * Rebuild the progress columns of a book from its remaining sessions.
     * The most recent session decides the last read page.
     */
    private async recalculateBookProgress(bookId: string): Promise<Book | null> {
        const book = await this.bookService.getBookById(bookId);
        if (!book) return null;

        const latestResult = await this.db.query(
            `SELECT id, to_page, end_time FROM sessions WHERE book_id = ? ORDER BY start_time DESC LIMIT 1`,
            [bookId]
        );
        const totalResult = await this.db.query(
            `SELECT COALESCE(SUM(seconds_read), 0) AS total FROM sessions WHERE book_id = ?`,
            [bookId]
        );

        const latest = latestResult.values?.[0];
        const progress = latest && book.pages > 0 ? (latest.to_page / book.pages) * 100 : 0;

        return this.bookService.updateBookById(bookId, {
            last_read_page: latest?.to_page ?? 0,
            last_read_date: latest?.end_time ?? null,
            last_session_id: latest?.id ?? null,
            progress,
            status: !latest ? 'pending' : progress >= 100 ? 'finished' : 'reading',
            seconds_read: totalResult.values?.[0]?.total ?? 0,
        });
    }
}