import { SQLiteDBConnection } from '@capacitor-community/sqlite';
import { Injectable } from '@angular/core';
import { AppResponse } from '../models/app.model';
import { DayStreak, StreakResult } from '../models/session.model';
import { format } from 'date-fns';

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
    async loadAppData(): Promise<AppResponse> {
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
                SELECT COALESCE(SUM(secondsRead), 0)
                FROM sessions
            ) AS totalSecondsRead,

            (
                SELECT COALESCE(SUM(secondsRead), 0)
                FROM sessions
                WHERE DATE(startTime) = DATE('now')
            ) AS todaySecondsRead
    `);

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
                statement: `
                INSERT INTO configs (key, value)
                VALUES (?, ?)
                ON CONFLICT(key) DO UPDATE SET value = excluded.value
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
     *   - secondsRead   : total detik baca pada hari itu
     *   - targetSeconds : target detik pertama yang ditemukan untuk hari itu
     *                     (gunakan kolom targetSeconds di tabel sessions)
     *   - percentage    : (secondsRead / targetSeconds) * 100, capped di 100
     *   - achieved      : true jika percentage >= 100
     *
     * currentStreak dihitung mundur dari hari ini (atau hari terakhir dalam
     * rentang jika endDate < hari ini) selama hari-hari berturut-turut achieved.
     *
     * @param startDate  'YYYY-MM-DD'
     * @param endDate    'YYYY-MM-DD'
     * @returns Promise<StreakResult>
     */
    async loadStreaks(startDate: string, endDate: string): Promise<StreakResult> {
        const result = await this.db.query(`
            SELECT
                DATE(startTime)                        AS date,
                COALESCE(SUM(secondsRead), 0)          AS secondsRead,
                COALESCE(MAX(targetSeconds), 0)        AS targetSeconds
            FROM sessions
            WHERE DATE(startTime) BETWEEN ? AND ?
            GROUP BY DATE(startTime)
            ORDER BY date ASC
        `, [startDate, endDate]);

        // Buat map dari hasil query agar pencarian O(1)
        const sessionMap = new Map<string, { secondsRead: number; targetSeconds: number }>();
        for (const row of (result.values ?? [])) {
            sessionMap.set(row.date, {
                secondsRead: row.secondsRead,
                targetSeconds: row.targetSeconds,
            });
        }

        // Iterasi setiap hari dalam rentang dan bangun array DayStreak
        const days: DayStreak[] = [];
        const current = new Date(startDate);
        const end = new Date(endDate);

        while (current <= end) {
            const dateStr = this.toDateString(current);
            const session = sessionMap.get(dateStr);

            const secondsRead = session?.secondsRead ?? 0;
            const targetSeconds = session?.targetSeconds ?? 0;

            const percentage = targetSeconds > 0
                ? Math.min(Math.round((secondsRead / targetSeconds) * 100), 100)
                : 0;

            days.push({
                date: dateStr,
                dayName: format(dateStr, 'eee'),
                secondsRead,
                targetSeconds,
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