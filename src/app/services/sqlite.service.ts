import { Injectable } from '@angular/core';

import { Capacitor } from '@capacitor/core';
import {
    CapacitorSQLite, SQLiteConnection, SQLiteDBConnection, CapacitorSQLitePlugin,
    capSQLiteUpgradeOptions,
} from '@capacitor-community/sqlite';

@Injectable()
export class SQLiteService {
    sqliteConnection!: SQLiteConnection;
    isService: boolean = false;
    platform!: string;
    sqlitePlugin!: CapacitorSQLitePlugin;
    native: boolean = false;

    constructor() { }

    /**
     * Plugin Initialization
     */
    async initializePlugin(): Promise<boolean> {
        this.platform = Capacitor.getPlatform();
        if (this.platform === 'ios' || this.platform === 'android') this.native = true;
        this.sqlitePlugin = CapacitorSQLite;
        this.sqliteConnection = new SQLiteConnection(this.sqlitePlugin);
        this.isService = true;
        return true;
    }

    async initWebStore(): Promise<void> {
        try {
            await this.sqliteConnection.initWebStore();
        } catch (err: any) {
            return Promise.reject(`initWebStore: ${err}`);
        }
    }

    async openDatabase(
        dbName: string,
        encrypted: boolean,
        mode: string,
        version: number,
        readonly: boolean
    ): Promise<SQLiteDBConnection> {
        let db: SQLiteDBConnection;
        const retCC = (await this.sqliteConnection.checkConnectionsConsistency()).result;
        let isConn = (await this.sqliteConnection.isConnection(dbName, readonly)).result;

        if (retCC && isConn) {
            db = await this.sqliteConnection.retrieveConnection(dbName, readonly);
        } else {
            db = await this.sqliteConnection.createConnection(dbName, encrypted, mode, version, readonly);
        }

        await db.open();
        return db;
    }

    async retrieveConnection(dbName: string, readonly: boolean): Promise<SQLiteDBConnection> {
        return await this.sqliteConnection.retrieveConnection(dbName, readonly);
    }

    async closeConnection(database: string, readonly?: boolean): Promise<void> {
        const readOnly = readonly ? readonly : false;
        return await this.sqliteConnection.closeConnection(database, readOnly);
    }

    async addUpgradeStatement(options: capSQLiteUpgradeOptions): Promise<void> {
        await this.sqlitePlugin.addUpgradeStatement(options);
        return;
    }

    async saveToStore(database: string): Promise<void> {
        return await this.sqliteConnection.saveToStore(database);
    }

    /**
     * Delete database dan recreate dengan migration ulang.
     * Version target diambil otomatis dari toVersion tertinggi di upgrade statements.
     *
     * @param dbName   Nama database
     * @param upgrade  Upgrade statement (migration) yang akan dijalankan ulang
     *
     * @example
     * await this.sqliteService.resetDatabase('mydb', upgradeStatements);
     *
     * ⚠️ Method ini menghapus SEMUA data. Pastikan ada konfirmasi user sebelum dipanggil.
     */
    async resetDatabase(
        dbName: string,
        upgrade: capSQLiteUpgradeOptions,
    ): Promise<SQLiteDBConnection> {
        if (!dbName || dbName.trim().length === 0) {
            return Promise.reject('resetDatabase: database name tidak boleh kosong.');
        }

        if (!upgrade.upgrade || upgrade.upgrade.length === 0) {
            return Promise.reject('resetDatabase: upgrade statements tidak boleh kosong.');
        }

        const version = Math.max(...upgrade.upgrade.map(u => u.toVersion));

        // 1. Tutup koneksi aktif jika ada
        try {
            const isConn = (await this.sqliteConnection.isConnection(dbName, false)).result;
            if (isConn) {
                await this.sqliteConnection.closeConnection(dbName, false);
            }
        } catch (e) {
            console.warn('[resetDatabase] close error:', e);
        }

        // 2. Inject database name & daftarkan migration
        const upgradeWithDb: capSQLiteUpgradeOptions = {
            ...upgrade,
            database: dbName,
        };
        await this.sqlitePlugin.addUpgradeStatement(upgradeWithDb);

        // 3. Buka koneksi dengan version=0 — hindari auto-migration
        const db = await this.sqliteConnection.createConnection(
            dbName, false, 'no-encryption', 0, false
        );
        await db.open();
        console.log('[resetDatabase] opened with version 0');

        // 4. Nonaktifkan foreign keys SEBELUM query tabel
        await db.execute('PRAGMA foreign_keys = OFF;');

        // 5. Ambil semua tabel & index
        const tablesResult = await db.query(
            `SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';`
        );

        const tables: string[] = (tablesResult.values ?? []).map((row: any) => row.name);
        console.log('[resetDatabase] tables to drop:', tables);

        // ← Urutkan: child table (yang punya FK) harus di-drop duluan
        const dropOrder = [
            'book_hashtags',  // FK ke books dan hashtags
            'sessions',       // FK ke books
            'books',
            'hashtags',
            'configs',
        ];

        // Tabel yang ada di DB tapi tidak ada di dropOrder (jaga-jaga ada tabel baru)
        const remaining = tables.filter(t => !dropOrder.includes(t));
        const orderedTables = [
            ...dropOrder.filter(t => tables.includes(t)),
            ...remaining,
        ];

        const indexResult = await db.query(
            `SELECT name FROM sqlite_master WHERE type='index' AND name NOT LIKE 'sqlite_%';`
        );
        const indexes: string[] = (indexResult.values ?? []).map((row: any) => row.name);
        console.log('[resetDatabase] indexes to drop:', indexes);

        // 6. Drop semua index
        for (const index of indexes) {
            console.log('[resetDatabase] dropping index:', index);
            await db.execute(`DROP INDEX IF EXISTS "${index}";`);
        }

        // 7. Drop semua tabel
        for (const table of orderedTables) {
            console.log('[resetDatabase] dropping table:', table);
            await db.execute(`DROP TABLE IF EXISTS "${table}";`);
        }

        // 8. Reset user_version ke 0
        await db.execute('PRAGMA user_version = 0;');
        console.log('[resetDatabase] user_version reset to 0');

        // 9. Aktifkan kembali foreign keys
        await db.execute('PRAGMA foreign_keys = ON;');

        // 10. Simpan ke store (web only)
        if (this.platform === 'web') {
            await this.sqliteConnection.saveToStore(dbName);
        }

        // 11. Tutup koneksi
        try {
            await this.sqliteConnection.closeConnection(dbName, false);
            console.log('[resetDatabase] connection closed');
        } catch (_) { }

        // 12. Daftarkan migration ulang
        await this.sqlitePlugin.addUpgradeStatement(upgradeWithDb);

        // 13. Buka fresh — migration v0→v9 dijalankan
        const freshDb = await this.sqliteConnection.createConnection(
            dbName, false, 'no-encryption', version, false
        );
        await freshDb.open();
        console.log('[resetDatabase] fresh db opened');

        // 14. Verifikasi
        const verifyResult = await freshDb.query(
            `SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';`
        );
        console.log('[resetDatabase] tables after migration:', verifyResult.values);

        // 15. Simpan ke store (web only)
        if (this.platform === 'web') {
            await this.sqliteConnection.saveToStore(dbName);
        }

        return freshDb;
    }
}