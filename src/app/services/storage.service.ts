import { Injectable } from '@angular/core';
import { SQLiteService } from './sqlite.service';
import { DbnameVersionService } from './dbname-version.service';
import { EntityUpgradeStatements } from '../db/upgrades/entity.upgrade.statements';
import { BookService } from './book.service';

@Injectable()
export class StorageService {
    private databaseName: string = '';
    private entityUpdStmts: EntityUpgradeStatements = new EntityUpgradeStatements();
    private versionUpgrades;
    private loadToVersion;

    constructor(
        private sqliteService: SQLiteService,
        private dbVerService: DbnameVersionService,
        private bookService: BookService   // <-- inject BookService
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

        // Serahkan koneksi DB ke BookService
        this.bookService.setDatabase(db);
        await this.bookService.getBooks();
    }
}