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
     * @param id number
     * @returns Promise<Session | null>
     */
    async getSessionById(id: number): Promise<SessionResponse | null> {
        let sessionResult = await this.db.query(
            'SELECT * FROM sessions WHERE id = ?',
            [id]
        );

        if (sessionResult.values && sessionResult.values.length > 0) {
            const session = sessionResult.values[0] as Session;
            const book = await this.bookService.getBookById(session.book);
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
        const { limit = 10, offset = 0, year, month, ...filters } = params || {};

        // Build dynamic WHERE clause for regular fields
        const filterFields = Object.keys(filters) as (keyof typeof filters)[];
        const whereClauses = filterFields.map(field => `${field} = ?`);
        const whereValues: unknown[] = filterFields.map(field => filters[field]);

        // Handle year/month filter via strftime on startTime
        if (year !== undefined) {
            whereClauses.push(`strftime('%Y', startTime) = ?`);
            whereValues.push(String(year).padStart(4, '0'));
        }

        if (month !== undefined) {
            whereClauses.push(`strftime('%m', startTime) = ?`);
            whereValues.push(String(month).padStart(2, '0'));
        }

        const whereSQL = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

        const result = await this.db.query(
            `SELECT * FROM sessions ${whereSQL} ORDER BY startTime DESC LIMIT ? OFFSET ?;`,
            [...whereValues, limit, offset]
        );

        const countResult = await this.db.query(
            `SELECT COUNT(*) as total FROM sessions ${whereSQL};`,
            whereValues
        );

        const results = (result.values ?? []) as Session[];
        const count = countResult.values?.[0]?.total ?? 0;

        const sessionResults = await Promise.all(results.map(async (session) => {
            const book = await this.bookService.getBookById(session.book);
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
        const { book, fromPage, toPage, secondsRead, startTime, endTime } = data;

        const sql = `INSERT INTO sessions (book, fromPage, toPage, secondsRead, startTime, endTime) VALUES (?, ?, ?, ?, ?, ?);`;
        const result = await this.db.run(sql, [book, fromPage, toPage, secondsRead, startTime, endTime]);
        let session = await this.getSessionById(Number(result.changes?.lastId));

        if (session) {
            // getting book 
            const book = await this.bookService.getBookById(session.book.id);
            if (book) {
                session = {
                    ...session,
                    book: book,
                } as SessionResponse;
            }

            const totalPages = book?.pages || 0;
            const progress = (session.toPage / totalPages) * 100;

            // update book
            const bookUpdated = await this.bookService.updateBookById(session.book.id, {
                lastReadPage: session.toPage,
                status: 'reading',
                lastReadDate: new Date().toISOString(),
                lastSessionId: session.id,
                progress: progress,
                secondsRead: (book?.secondsRead ?? 0) + secondsRead,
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
    async updateSessionById(id: string, active: number): Promise<void> {
        const sql = `UPDATE sessions SET active = ? WHERE id = ?`;
        await this.db.run(sql, [active, id]);
        await this.getSessions();
    }

    /**
     * Delete session by id
     * 
     * @param id string
     * @returns Promise<void>
     */
    async deleteSessionById(id: string): Promise<void> {
        const sql = `DELETE FROM sessions WHERE id = ?`;
        await this.db.run(sql, [id]);
        await this.getSessions();
    }
}