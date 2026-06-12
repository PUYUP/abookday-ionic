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
                    secondsRead INTEGER DEFAULT 0,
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
                    targetSeconds INTEGER DEFAULT 0
                );
                `,
            ]
        },
        {
            toVersion: 3,
            statements: [
                `
                CREATE TABLE IF NOT EXISTS configs(
                    key TEXT PRIMARY KEY,
                    value TEXT
                );
                `,
                `
                INSERT INTO configs (key, value) VALUES ('dailyTargetSeconds',  2700);
                `
            ]
        },
    ]
}
