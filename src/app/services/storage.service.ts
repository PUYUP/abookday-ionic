import { Injectable } from '@angular/core';
import { SQLiteService } from './sqlite.service';
import { DbnameVersionService } from './dbname-version.service';
import { EntityUpgradeStatements } from '../db/upgrades/entity.upgrade.statements';
import { BookService } from './book.service';
import { SessionService } from './session.service';
import { AppService } from './app.service';
import { BackupService } from './backup.service';
import { HashtagService } from './hashtags.service';
import { SQLiteDBConnection } from '@capacitor-community/sqlite';

@Injectable()
export class StorageService {
    private databaseName: string = '';
    private entityUpdStmts: EntityUpgradeStatements = new EntityUpgradeStatements();
    private versionUpgrades;
    private loadToVersion;

    constructor(
        private sqliteService: SQLiteService,
        private hashtagService: HashtagService,
        private dbVerService: DbnameVersionService,
        private bookService: BookService,
        private sessionService: SessionService,
        private backupService: BackupService,
        private appService: AppService,

    ) {
        this.versionUpgrades = this.entityUpdStmts.userUpgrades;
        this.loadToVersion = this.versionUpgrades[this.versionUpgrades.length - 1].toVersion;
    }

    async initializeDatabase(dbName: string): Promise<void> {
        this.databaseName = dbName;

        await this.sqliteService.addUpgradeStatement({
            database: this.databaseName,
            upgrade: this.versionUpgrades,
        });

        const db = await this.sqliteService.openDatabase(
            this.databaseName,
            false,
            'no-encryption',
            this.loadToVersion,
            false
        );

        this.dbVerService.set(this.databaseName, this.loadToVersion);
        await this.reinitializeServices(db); // ← ekstrak ke method terpisah
    }

    /**
     * Serahkan koneksi DB baru ke semua service lalu reload data.
     * Dipanggil saat init pertama atau setelah reset database.
     */
    async reinitializeServices(db: SQLiteDBConnection): Promise<void> {
        // 1. Set koneksi baru ke semua service
        this.hashtagService.setDatabase(db);
        this.bookService.setDatabase(db);
        this.sessionService.setDatabase(db);
        this.backupService.setDatabase(db);
        this.appService.setDatabase(db);

        // 2. Reload semua data
        await Promise.all([
            this.hashtagService.getAllHashtags(),
            this.bookService.getBooks(),
            this.sessionService.getSessions(),
            this.backupService.getUnsyncedCounts(),
            this.appService.loadAppData(),
            this.appService.loadConfigs(),
        ]);
    }
}