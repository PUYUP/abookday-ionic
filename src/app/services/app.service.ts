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
                ) AS totalSecondsRead
        `);

        return result.values ? result.values[0] : {
            totalBooksCompleted: 0,
            totalSecondsRead: 0,
            totalBooksPending: 0,
            totalBooksReading: 0,
        };
    }

}