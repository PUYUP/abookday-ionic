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
        },
        {
            toVersion: 6,
            statements: [
                `ALTER TABLE books ADD COLUMN format TEXT DEFAULT 'paperback';`
            ]
        },
        {
            toVersion: 7,
            statements: [
                `ALTER TABLE books ADD COLUMN hashtags TEXT DEFAULT NULL;`
            ]
        },
        {
            toVersion: 8,
            statements: [
                `
                CREATE TABLE IF NOT EXISTS hashtags(
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    slug TEXT NOT NULL,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    synced_at DATETIME DEFAULT NULL,
                    UNIQUE(slug)
                );
                `,
                `
                CREATE INDEX IF NOT EXISTS idx_hashtags_slug
                ON hashtags(slug);
                `
            ]
        },
        // ─── v9: buat tabel relasi book-hashtag ──────────────────────────────────────
        {
            toVersion: 9,
            statements: [
                `
                CREATE TABLE IF NOT EXISTS book_hashtags(
                    id TEXT PRIMARY KEY,
                    book_id TEXT NOT NULL,
                    hashtag_id TEXT NOT NULL,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    synced_at DATETIME DEFAULT NULL,
                    UNIQUE(book_id, hashtag_id),

                    FOREIGN KEY(book_id)
                        REFERENCES books(id)
                        ON DELETE CASCADE,

                    FOREIGN KEY(hashtag_id)
                        REFERENCES hashtags(id)
                        ON DELETE CASCADE
                );
                `,
                `
                CREATE INDEX IF NOT EXISTS idx_book_hashtags_book_id
                ON book_hashtags(book_id);
                `,
                `
                CREATE INDEX IF NOT EXISTS idx_book_hashtags_hashtag_id
                ON book_hashtags(hashtag_id);
                `
            ]
        },
    ]
}