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
                    active INTEGER DEFAULT 1,
                    private INTEGER DEFAULT 0,
                    synced_at DATETIME DEFAULT NULL,  -- ← pindah dari v4
                    cover_url TEXT DEFAULT NULL,      -- ← pindah dari v5
                    format TEXT DEFAULT 'paperback',  -- ← pindah dari v6
                    hashtags TEXT DEFAULT NULL        -- ← pindah dari v7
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
                    target_seconds INTEGER DEFAULT 0,
                    synced_at DATETIME DEFAULT NULL   -- ← pindah dari v4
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
                    value TEXT,
                    synced_at DATETIME DEFAULT NULL   -- ← pindah dari v4
                );
                `,
                // Marked as synced: a default must not overwrite the user's own setting on the server
                `INSERT INTO configs (key, value, synced_at) VALUES ('dailyTargetSeconds', 2700, datetime('now'));`
            ]
        },
        // v4-v7 jadi no-op agar nomor versi tidak loncat
        {
            toVersion: 4,
            statements: [`SELECT 1;`]
        },
        {
            toVersion: 5,
            statements: [`SELECT 1;`]
        },
        {
            toVersion: 6,
            statements: [`SELECT 1;`]
        },
        {
            toVersion: 7,
            statements: [`SELECT 1;`]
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
                `CREATE INDEX IF NOT EXISTS idx_hashtags_slug ON hashtags(slug);`
            ]
        },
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
                    FOREIGN KEY(book_id) REFERENCES books(id) ON DELETE CASCADE,
                    FOREIGN KEY(hashtag_id) REFERENCES hashtags(id) ON DELETE CASCADE
                );
                `,
                `CREATE INDEX IF NOT EXISTS idx_book_hashtags_book_id ON book_hashtags(book_id);`,
                `CREATE INDEX IF NOT EXISTS idx_book_hashtags_hashtag_id ON book_hashtags(hashtag_id);`
            ]
        },
        {
            toVersion: 10,
            statements: [
                `CREATE INDEX IF NOT EXISTS idx_sessions_book_start ON sessions(book_id, start_time);`,
                `CREATE INDEX IF NOT EXISTS idx_sessions_start_time ON sessions(start_time);`
            ]
        },
        {
            toVersion: 11,
            statements: [
                `
                CREATE TABLE IF NOT EXISTS deletions(
                    table_name TEXT NOT NULL,
                    row_id TEXT NOT NULL,
                    PRIMARY KEY(table_name, row_id)
                );
                `,
                // cover_url now means "this cover is uploaded". Covers replaced after a restore
                // still carry the old URL, so clear it to have them uploaded once more.
                `UPDATE books SET cover_url = NULL, synced_at = NULL
                    WHERE cover IS NOT NULL AND cover <> id AND cover NOT LIKE 'http%' AND cover_url IS NOT NULL;`
            ]
        },
        {
            toVersion: 12,
            statements: [
                // Sync private books again, so their covers move to the private bucket
                `UPDATE books SET synced_at = NULL WHERE private = 1 AND cover IS NOT NULL;`
            ]
        },
        {
            toVersion: 13,
            statements: [
                `
                CREATE TABLE IF NOT EXISTS notes(
                    id TEXT PRIMARY KEY,
                    book_id TEXT NOT NULL,
                    session_id TEXT,
                    kind TEXT NOT NULL DEFAULT 'note',
                    text TEXT NOT NULL,
                    page INTEGER,
                    created_at DATETIME NOT NULL,
                    updated_at DATETIME NOT NULL,
                    synced_at DATETIME DEFAULT NULL
                );
                `,
                `CREATE INDEX IF NOT EXISTS idx_notes_book ON notes(book_id, created_at);`
            ]
        },
        {
            // Notes belong to a session, which already knows the book: book_id goes away
            toVersion: 14,
            statements: [
                // Keep notes of books that have no session yet by giving them an empty one
                `INSERT INTO sessions (id, book_id, from_page, to_page, start_time, end_time, seconds_read, target_seconds)
                    SELECT MIN(n.id), n.book_id, COALESCE(MAX(n.page), 0), COALESCE(MAX(n.page), 0), MIN(n.created_at), MIN(n.created_at), 0, 0
                    FROM notes n
                    WHERE n.book_id IN (SELECT id FROM books) AND n.book_id NOT IN (SELECT book_id FROM sessions)
                    GROUP BY n.book_id;`,
                `
                CREATE TABLE IF NOT EXISTS notes_new(
                    id TEXT PRIMARY KEY,
                    session_id TEXT NOT NULL,
                    kind TEXT NOT NULL DEFAULT 'note',
                    text TEXT NOT NULL,
                    page INTEGER,
                    created_at DATETIME NOT NULL,
                    updated_at DATETIME NOT NULL,
                    synced_at DATETIME DEFAULT NULL
                );
                `,
                // Its own session, else the last one before the note was written, else the first one after it
                `INSERT INTO notes_new (id, session_id, kind, text, page, created_at, updated_at)
                    SELECT n.id,
                        COALESCE(
                            (SELECT s.id FROM sessions s WHERE s.id = n.session_id),
                            (SELECT s.id FROM sessions s WHERE s.book_id = n.book_id AND s.start_time <= n.created_at ORDER BY s.start_time DESC LIMIT 1),
                            (SELECT s.id FROM sessions s WHERE s.book_id = n.book_id ORDER BY s.start_time LIMIT 1)
                        ),
                        n.kind, n.text, n.page, n.created_at, n.updated_at
                    FROM notes n
                    WHERE n.book_id IN (SELECT id FROM books);`,
                `DROP TABLE notes;`,
                `ALTER TABLE notes_new RENAME TO notes;`,
                `CREATE INDEX IF NOT EXISTS idx_notes_session ON notes(session_id);`
            ]
        },
        {
            // One kind of note only. What used to be a quote keeps its quotation marks.
            toVersion: 15,
            statements: [
                `
                CREATE TABLE IF NOT EXISTS notes_new(
                    id TEXT PRIMARY KEY,
                    session_id TEXT NOT NULL,
                    text TEXT NOT NULL,
                    page INTEGER,
                    created_at DATETIME NOT NULL,
                    updated_at DATETIME NOT NULL,
                    synced_at DATETIME DEFAULT NULL
                );
                `,
                `INSERT INTO notes_new (id, session_id, text, page, created_at, updated_at, synced_at)
                    SELECT id, session_id,
                        CASE WHEN kind = 'quote' THEN '“' || text || '”' ELSE text END,
                        page, created_at, updated_at,
                        CASE WHEN kind = 'quote' THEN NULL ELSE synced_at END
                    FROM notes;`,
                `DROP TABLE notes;`,
                `ALTER TABLE notes_new RENAME TO notes;`,
                `CREATE INDEX IF NOT EXISTS idx_notes_session ON notes(session_id);`
            ]
        },
    ]
}