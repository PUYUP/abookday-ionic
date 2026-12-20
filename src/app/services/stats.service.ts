import { Injectable } from '@angular/core';
import { SQLiteDBConnection } from '@capacitor-community/sqlite';
import { addDays, differenceInCalendarDays } from 'date-fns';

export interface MonthStats {
    seconds: number;
    pages: number;
}

export interface YearStats {
    year: number;
    /** January first, always 12 */
    months: MonthStats[];
    seconds: number;
    pages: number;
    readingDays: number;
    finishedBooks: { id: string; title: string }[];
}

const MAX_ESTIMATE_DAYS = 180;
const PAUSED_AFTER_DAYS = 30;

@Injectable({ providedIn: 'root' })
export class StatsService {

    private db!: SQLiteDBConnection;

    setDatabase(db: SQLiteDBConnection): void {
        this.db = db;
    }

    /** The year of the first session, or null without sessions. */
    async firstYear(): Promise<number | null> {
        const result = await this.db.query(`SELECT MIN(start_time) AS first FROM sessions WHERE book_id IN (SELECT id FROM books)`);
        const first = result.values?.[0]?.first;
        return first ? new Date(first).getFullYear() : null;
    }

    async year(year: number): Promise<YearStats> {
        const range = [new Date(year, 0, 1).toISOString(), new Date(year + 1, 0, 1).toISOString()];

        const monthRows = await this.db.query(
            `SELECT CAST(strftime('%m', s.start_time, 'localtime') AS INTEGER) AS month,
                    COALESCE(SUM(s.seconds_read), 0) AS seconds,
                    COALESCE(SUM(CASE WHEN b.format = 'audiobook' THEN 0 ELSE s.to_page - s.from_page + 1 END), 0) AS pages
             FROM sessions s INNER JOIN books b ON b.id = s.book_id
             WHERE s.start_time >= ? AND s.start_time < ?
             GROUP BY month`,
            range
        );
        const dayRows = await this.db.query(
            `SELECT COUNT(DISTINCT DATE(s.start_time, 'localtime')) AS days
             FROM sessions s INNER JOIN books b ON b.id = s.book_id
             WHERE s.start_time >= ? AND s.start_time < ?`,
            range
        );
        // a book is finished on the day of its last session
        const finishedRows = await this.db.query(
            `SELECT b.id, b.title, MAX(s.start_time) AS finished
             FROM books b INNER JOIN sessions s ON s.book_id = b.id
             WHERE b.status = 'finished'
             GROUP BY b.id
             HAVING finished >= ? AND finished < ?
             ORDER BY finished`,
            range
        );

        const months: MonthStats[] = Array.from({ length: 12 }, () => ({ seconds: 0, pages: 0 }));
        for (const row of monthRows.values ?? []) {
            months[row.month - 1] = { seconds: row.seconds, pages: row.pages };
        }
        return {
            year,
            months,
            seconds: months.reduce((sum, month) => sum + month.seconds, 0),
            pages: months.reduce((sum, month) => sum + month.pages, 0),
            readingDays: dayRows.values?.[0]?.days ?? 0,
            finishedBooks: (finishedRows.values ?? []).map(({ id, title }) => ({ id, title })),
        };
    }

    /**
     * When the book would be finished at the reader's own pace, breaks included.
     * null when it can't be said honestly: too little data, resting, or too far away.
     */
    async finishEstimate(bookId: string, now = new Date()): Promise<Date | null> {
        const result = await this.db.query(
            `SELECT b.pages, b.last_read_page,
                    MIN(s.start_time) AS first, MAX(s.start_time) AS last, MIN(s.from_page) AS from_page,
                    COUNT(DISTINCT DATE(s.start_time, 'localtime')) AS days
             FROM books b INNER JOIN sessions s ON s.book_id = b.id
             WHERE b.id = ?
             GROUP BY b.id`,
            [bookId]
        );
        const row = result.values?.[0];
        if (!row || row.days < 2) return null;

        const remaining = row.pages - row.last_read_page;
        const read = row.last_read_page - row.from_page + 1;
        if (remaining <= 0 || read <= 0) return null;
        if (differenceInCalendarDays(now, new Date(row.last)) > PAUSED_AFTER_DAYS) return null;

        const elapsed = differenceInCalendarDays(now, new Date(row.first)) + 1;
        const days = Math.ceil(remaining / (read / elapsed));
        return days <= MAX_ESTIMATE_DAYS ? addDays(now, days) : null;
    }
}
