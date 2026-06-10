export class EntityUpgradeStatements {
    userUpgrades = [
        {
            toVersion: 1,
            statements: [
                `
                CREATE TABLE IF NOT EXISTS books(
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    title TEXT NOT NULL,
                    author TEXT,
                    cover TEXT,
                    type TEXT NOT NULL,
                    pages INTEGER NOT NULL,
                    status TEXT NOT NULL,
                    startDate TEXT NOT NULL,
                    endDate TEXT,
                    lastReadPage INTEGER DEFAULT 0,
                    lastReadDate DATETIME,
                    lastSessionId INTEGER,
                    progress INTEGER DEFAULT 0,
                    progressBarColor TEXT,
                    active INTEGER DEFAULT 1
                );

                CREATE TABLE IF NOT EXISTS sessions(
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    book INTEGER NOT NULL,
                    fromPage INTEGER NOT NULL,
                    toPage INTEGER NOT NULL,
                    startTime DATETIME,
                    endTime DATETIME,
                    secondsRead INTEGER,
                    targetSeconds INTEGER DEFAULT 0
                );
                `,
            ]
        },
        {
            toVersion: 2,
            statements: [
                `
                ALTER TABLE books
                ADD COLUMN secondsRead INTEGER DEFAULT 0;
                `
            ]
        }
    ]
}
