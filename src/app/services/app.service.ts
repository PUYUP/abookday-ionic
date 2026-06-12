import { SQLiteDBConnection } from '@capacitor-community/sqlite';
import { Injectable } from '@angular/core';
import { AppResponse } from '../models/app.model';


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
        const result = await this.db.query(`
        SELECT * FROM configs
    `);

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

}