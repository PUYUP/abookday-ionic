import { Injectable } from '@angular/core';
import { SQLiteService } from './sqlite.service';
import { DbnameVersionService } from './dbname-version.service';
import { EntityUpgradeStatements } from '../db/upgrades/entity.upgrade.statements';
import { BookService } from './book.service';
import { SessionService } from './session.service';
import { AppService } from './app.service';
import { BackupService } from './backup.service';
import { StatsService } from './stats.service';
import { NoteService } from './note.service';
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
        private noteService: NoteService,
        private statsService: StatsService,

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
     * Serahkan koneksi DB baru ke semua service.
     * Data dimuat oleh masing-masing halaman, bukan di sini.
     * Dipanggil saat init pertama atau setelah reset database.
     */
    async reinitializeServices(db: SQLiteDBConnection): Promise<void> {
        this.hashtagService.setDatabase(db);
        this.bookService.setDatabase(db);
        this.sessionService.setDatabase(db);
        this.backupService.setDatabase(db);
        this.appService.setDatabase(db);
        this.noteService.setDatabase(db);
        this.statsService.setDatabase(db);
    }
}
