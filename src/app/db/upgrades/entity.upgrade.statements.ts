export class EntityUpgradeStatements {
    userUpgrades = [
        {
            toVersion: 1,
            statements: [
                `
                CREATE TABLE IF NOT EXISTS books(
                    id TEXT PRIMARY KEY,
                    title TEXT NOT NULL,
                    author TEXT,
                    cover TEXT,
                    type TEXT NOT NULL,
                    pages INTEGER NOT NULL,
                    status TEXT NOT NULL,
                    start_date TEXT NOT NULL,
                    end_date TEXT,
                    last_read_page INTEGER DEFAULT 0,
                    last_read_date DATETIME,
                    last_session_id TEXT,
                    progress INTEGER DEFAULT 0,
                    progress_bar_color TEXT,
                    seconds_read INTEGER DEFAULT 0,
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
                    id TEXT PRIMARY KEY,
                    book_id TEXT NOT NULL,
                    from_page INTEGER NOT NULL,
                    to_page INTEGER NOT NULL,
                    start_time DATETIME,
                    end_time DATETIME,
                    seconds_read INTEGER,
                    target_seconds INTEGER DEFAULT 0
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
        // ─── v4: tambah kolom synced_at ke semua tabel ─────────────────────────
        {
            toVersion: 4,
            statements: [
                `ALTER TABLE books    ADD COLUMN synced_at DATETIME DEFAULT NULL;`,
                `ALTER TABLE sessions ADD COLUMN synced_at DATETIME DEFAULT NULL;`,
                `ALTER TABLE configs  ADD COLUMN synced_at DATETIME DEFAULT NULL;`,
            ]
        },
        {
            toVersion: 5,
            statements: [
                `ALTER TABLE books ADD COLUMN cover_url TEXT DEFAULT NULL;`
            ]
        }
    ]
}