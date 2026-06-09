export class EntityUpgradeStatements {
    userUpgrades = [
        {
            toVersion: 1,
            statements: [
                `
                CREATE TABLE IF NOT EXISTS books(
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    title TEXT NOT NULL,
                    coverUrl TEXT,
                    type TEXT,
                    pages INTEGER,
                    status TEXT,
                    startDate DATE,
                    endDate DATE,
                    active INTEGER DEFAULT 1
                );
                `,
            ]
        },
        {
            toVersion: 2,
            statements: [
                `
                CREATE TABLE IF NOT EXISTS sessions(
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    book INTEGER NOT NULL,
                    fromPage INTEGER NOT NULL,
                    toPage INTEGER NOT NULL,
                    startTime DATETIME,
                    endTime DATETIME,
                    secondsRead INTEGER,
                );
                `,
            ]
        },
    ]
}
