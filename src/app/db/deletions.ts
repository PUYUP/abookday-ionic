import { capSQLiteSet } from '@capacitor-community/sqlite';

export type SyncedTable = 'books' | 'sessions' | 'hashtags' | 'book_hashtags' | 'notes';

/**
 * Remembers a deleted row until the deletion has reached the server.
 * Run it in the same transaction as the delete itself.
 */
export function recordDeletion(table: SyncedTable, id: string): capSQLiteSet {
    return {
        statement: `INSERT OR REPLACE INTO deletions (table_name, row_id) VALUES (?, ?)`,
        values: [table, id],
    };
}
