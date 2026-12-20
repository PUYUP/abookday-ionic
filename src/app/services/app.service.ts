import { SQLiteDBConnection } from '@capacitor-community/sqlite';
import { Injectable } from '@angular/core';
import { AppResponse } from '../models/app.model';
import { DayStreak, StreakResult } from '../models/session.model';
import { addDays, format, parseISO } from 'date-fns';

// Sessions of books deleted in older versions may still exist; don't count them
const hasBook = `book_id IN (SELECT id FROM books)`;

@Injectable()
export class AppService {

    private db!: SQLiteDBConnection;

    // Dipanggil oleh StorageService setelah DB siap
    setDatabase(db: SQLiteDBConnection): void {
        this.db = db;
    }

    /**
     * Get app data
     * 
     * @returns Promise<AppResponse | null>
     */
    async loadAppData(
        dateFrom?: string,
        dateTo?: string
    ): Promise<AppResponse> {
        // Build range filter for sessions
        // start_time is stored in UTC, so convert to local time before taking the date
        const localDate = `DATE(start_time, 'localtime')`;
        let rangeFilter = `${localDate} = DATE('now', 'localtime')`;
        let rangeValues: string[] = [];

        if (dateFrom && dateTo) {
            rangeFilter = `${localDate} BETWEEN DATE(?) AND DATE(?)`;
            rangeValues = [dateFrom, dateTo];
        } else if (dateFrom) {
            rangeFilter = `${localDate} >= DATE(?)`;
            rangeValues = [dateFrom];
        } else if (dateTo) {
            rangeFilter = `${localDate} <= DATE(?)`;
            rangeValues = [dateTo];
        }

        const result = await this.db.query(`
        SELECT
            (
                SELECT COUNT(*)
                FROM books
                WHERE status = 'reading'
            ) AS totalBooksReading,

            (
                SELECT COUNT(*)
                FROM books
                WHERE status = 'finished'
            ) AS totalBooksCompleted,

            (
                SELECT COUNT(*)
                FROM books
                WHERE status = 'pending'
            ) AS totalBooksPending,

            (
                SELECT COALESCE(SUM(seconds_read), 0)
                FROM sessions
                WHERE ${hasBook}
            ) AS totalSecondsRead,

            (
                SELECT COALESCE(SUM(seconds_read), 0)
                FROM sessions
                WHERE ${rangeFilter} AND ${hasBook}
            ) AS todaySecondsRead
        `, rangeValues);

        return result.values ? result.values[0] : {
            totalBooksCompleted: 0,
            totalSecondsRead: 0,
            totalBooksPending: 0,
            totalBooksReading: 0,
            todaySecondsRead: 0,
        };
    }

    /**
     * Get configs
     */
    async loadConfigs(): Promise<any> {
        const result = await this.db.query(`SELECT * FROM configs`);
        const configs: any = {};

        result.values?.forEach((row: any) => {
            let value = row.value;

            if (typeof value === 'string') {
                try {
                    value = JSON.parse(value);
                } catch {
                    // bukan JSON, biarkan sebagai string
                }
            }

            configs[row.key] = value;
        });

        return configs;
    }

    /**
     * Update configs
     */
    async updateConfigs(updates: Record<string, any>): Promise<any> {
        const { type, ...conf } = updates;
        const entries = Object.entries(conf);

        if (entries.length === 0) return;

        const statements = entries.map(([key, value]) => {
            const serialized =
                typeof value === 'object' && value !== null
                    ? JSON.stringify(value)
                    : String(value);

            return {
                statement:
                    `
                    INSERT INTO configs (key, value, synced_at)
                    VALUES (?, ?, NULL)
                    ON CONFLICT(key) DO UPDATE SET value = excluded.value, synced_at = NULL
                    `,
                values: [key, serialized],
            };
        });

        await this.db.executeSet(statements);
        return conf;
    }

    /**
     * Get streak data within a date range.
     *
     * Setiap hari dalam rentang dihitung berdasarkan agregasi sesi:
     *   - seconds_read   : total detik baca pada hari itu
     *   - target_seconds : target detik pertama yang ditemukan untuk hari itu
     *                     (gunakan kolom target_seconds di tabel sessions)
     *   - percentage    : (seconds_read / target_seconds) * 100, capped di 100
     *   - achieved      : true jika percentage >= 100
     *
     * currentStreak dihitung mundur dari hari ini (atau hari terakhir dalam
     * rentang jika end_date < hari ini) selama hari-hari berturut-turut achieved.
     *
     * @param start_date  'YYYY-MM-DD'
     * @param end_date    'YYYY-MM-DD'
     * @returns Promise<StreakResult>
     */
    async loadStreaks(start_date: string, end_date: string): Promise<StreakResult> {
        const result = await this.db.query(`
            SELECT
                DATE(start_time, 'localtime')           AS date,
                COALESCE(SUM(seconds_read), 0)          AS seconds_read,
                COALESCE(MAX(target_seconds), 0)        AS target_seconds
            FROM sessions
            WHERE start_time >= ? AND start_time < ? AND ${hasBook}
            GROUP BY DATE(start_time, 'localtime')
            ORDER BY date ASC
        `, [parseISO(start_date).toISOString(), addDays(parseISO(end_date), 1).toISOString()]);

        // Buat map dari hasil query agar pencarian O(1)
        const sessionMap = new Map<string, { seconds_read: number; target_seconds: number }>();
        for (const row of (result.values ?? [])) {
            sessionMap.set(row.date, {
                seconds_read: row.seconds_read,
                target_seconds: row.target_seconds,
            });
        }

        // Iterasi setiap hari dalam rentang dan bangun array DayStreak
        const days: DayStreak[] = [];
        const current = parseISO(start_date);
        const end = parseISO(end_date);

        while (current <= end) {
            const dateStr = this.toDateString(current);
            const session = sessionMap.get(dateStr);

            const seconds_read = session?.seconds_read ?? 0;
            const target_seconds = session?.target_seconds ?? 0;

            const percentage = target_seconds > 0
                ? Math.min(Math.round((seconds_read / target_seconds) * 100), 100)
                : 0;

            days.push({
                date: dateStr,
                dayName: format(current, 'eee'),
                seconds_read,
                target_seconds,
                percentage,
                achieved: percentage >= 100,
            });

            current.setDate(current.getDate() + 1);
        }

        // --- Hitung currentStreak ---
        // Mulai dari hari terakhir dalam rentang, mundur selama achieved
        let currentStreak = 0;
        for (let i = days.length - 1; i >= 0; i--) {
            if (days[i].achieved) {
                currentStreak++;
            } else {
                break;
            }
        }

        // --- Hitung longestStreak dalam rentang ---
        let longestStreak = 0;
        let runningStreak = 0;
        for (const day of days) {
            if (day.achieved) {
                runningStreak++;
                if (runningStreak > longestStreak) {
                    longestStreak = runningStreak;
                }
            } else {
                runningStreak = 0;
            }
        }

        // --- Total hari achieved ---
        const totalAchieved = days.filter(d => d.achieved).length;

        return { days, currentStreak, longestStreak, totalAchieved };
    }

    // ---------------------------------------------------------------------------
    // Helper
    // ---------------------------------------------------------------------------

    /** Format Date ke 'YYYY-MM-DD' tanpa ketergantungan library eksternal */
    private toDateString(date: Date): string {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }
}