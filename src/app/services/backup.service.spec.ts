import { TestBed } from '@angular/core/testing';
import { createConnection, createTestDatabase } from '../testing/sqlite';
import { BackupService } from './backup.service';
import { CoverDbService } from './cover-db.service';
import { HashtagService } from './hashtags.service';
import { SupabaseService } from './supabase.service';

/** Minimal in-memory stand-in for the Supabase client. Returns at most `maxRows` per request. */
class FakeServer {
  tables: Record<string, any[]> = { books: [], sessions: [], configs: [], hashtags: [], book_hashtags: [], notes: [] };
  uploads: string[] = [];
  failUpload = false;
  failTable = '';
  missingTable = '';
  maxRows = 2;
  beforeUpsert: (table: string, rows: any[]) => void | Promise<void> = () => undefined;

  files: Record<string, Map<string, Blob>> = { 'book-covers': new Map(), 'book-covers-private': new Map() };
  failRemove = false;

  storage = {
    from: (bucket: string) => ({
      upload: async (path: string, blob: Blob) => {
        if (this.failUpload) return { error: new Error('offline') };
        this.uploads.push(path);
        this.files[bucket].set(path, blob);
        return { error: null };
      },
      remove: async (paths: string[]) => {
        if (this.failRemove) return { error: new Error('offline') };
        paths.forEach(path => this.files[bucket].delete(path));
        return { error: null };
      },
      download: async (path: string) => ({ data: this.files[bucket].get(path), error: null }),
      getPublicUrl: (path: string) => ({ data: { publicUrl: `https://cdn.test/object/public/${bucket}/${path}` } }),
    }),
  };

  from(table: string) {
    const filters: ((row: any) => boolean)[] = [];
    let range: [number, number] = [0, Infinity];
    let remove = false;
    const query: any = {
      select: () => query,
      order: () => query,
      delete: () => { remove = true; return query; },
      eq: (col: string, value: unknown) => { filters.push(r => r[col] === value); return query; },
      in: (col: string, values: unknown[]) => { filters.push(r => values.includes(r[col])); return query; },
      range: (from: number, to: number) => { range = [from, to]; return query; },
      upsert: async (rows: any[]) => {
        if (table === this.missingTable) return { error: { code: 'PGRST205', message: 'missing' } };
        await this.beforeUpsert(table, rows);
        const id = table === 'configs' ? 'key' : 'id';
        for (const row of rows) {
          const existing = this.tables[table].find(r => r[id] === row[id]);
          if (existing) Object.assign(existing, row); else this.tables[table].push({ ...row });
        }
        return { error: null };
      },
      then: (resolve: any, reject: any) => {
        const matches = (r: any) => filters.every(f => f(r));
        let result: any;
        if (table === this.missingTable) {
          result = { data: null, error: { code: 'PGRST205', message: 'missing' } };
        } else if (table === this.failTable) {
          result = { data: null, error: { message: 'server error' } };
        } else if (remove) {
          this.tables[table] = this.tables[table].filter(r => !matches(r));
          result = { error: null };
        } else {
          const to = Math.min(range[1] + 1, range[0] + this.maxRows);
          result = { data: this.tables[table].filter(matches).slice(range[0], to), error: null };
        }
        return Promise.resolve(result).then(resolve, reject);
      },
    };
    return query;
  }
}

describe('BackupService', () => {
  let db: any;
  let server: FakeServer;
  let backup: BackupService;
  let hashtags: HashtagService;
  let covers: Map<string, Blob>;

  const rows = (sql: string) => db.exec(sql)[0]?.values ?? [];
  const addBook = (id: string, cover: string | null = null) => db.run(
    `INSERT INTO books (id, title, type, pages, status, start_date, cover) VALUES (?, ?, 'fiction', 100, 'reading', '2026-01-01', ?)`,
    [id, id, cover]
  );
  const addSession = (id: string, book_id: string) => db.run(
    `INSERT INTO sessions (id, book_id, from_page, to_page, seconds_read) VALUES (?, ?, 1, 2, 60)`, [id, book_id]
  );
  const onServer = (table: string) => server.tables[table].map(r => r.id);
  const remoteBook = (id: string) => ({
    id, user_id: 'u1', title: id, type: 'fiction', pages: 100, status: 'reading', start_date: '2026-01-01', cover: null,
  });

  beforeEach(async () => {
    db = await createTestDatabase();
    server = new FakeServer();
    covers = new Map();
    TestBed.configureTestingModule({
      providers: [
        HashtagService,
        { provide: SupabaseService, useValue: { client: server, getUser: async () => ({ id: 'u1' }) } },
        {
          provide: CoverDbService, useValue: {
            getCover: async (id: string) => covers.get(id),
            saveCover: async (id: string, blob: Blob) => covers.set(id, blob),
          }
        },
      ],
    });
    backup = TestBed.inject(BackupService);
    hashtags = TestBed.inject(HashtagService);
    const connection = createConnection(db);
    backup.setDatabase(connection);
    hashtags.setDatabase(connection);
  });

  afterEach(() => db.close());

  it('uploads a cover once, and again only when it is replaced', async () => {
    covers.set('c1', new Blob(['1'], { type: 'image/png' }));
    covers.set('c2', new Blob(['2'], { type: 'image/png' }));
    addBook('b1', 'c1');
    await backup.syncAll();
    db.run(`UPDATE books SET progress = 10, synced_at = NULL`);
    await backup.syncAll();
    expect(server.uploads.length).toBe(1);
    expect(server.tables['books'][0]).toEqual(jasmine.objectContaining({
      progress: 10, cover: 'https://cdn.test/object/public/book-covers/covers/u1/b1.png?v=c1',
    }));

    db.run(`UPDATE books SET cover = 'c2', cover_url = NULL, synced_at = NULL`);
    await backup.syncAll();
    expect(server.uploads.length).toBe(2);
    expect(server.tables['books'][0].cover).toContain('?v=c2');
  });

  it('moves the cover between buckets when a book becomes private or public', async () => {
    const places = () => ['book-covers', 'book-covers-private'].map(bucket => server.files[bucket].size);
    covers.set('c1', new Blob(['1'], { type: 'image/png' }));
    addBook('b1', 'c1');
    await backup.syncAll();
    expect(places()).toEqual([1, 0]);

    db.run(`UPDATE books SET private = 1, synced_at = NULL`);
    server.failRemove = true;
    await backup.syncAll();
    expect(rows(`SELECT COUNT(*) FROM books WHERE synced_at IS NULL`)).toEqual([[1]]);

    server.failRemove = false;
    await backup.syncAll();
    expect(places()).toEqual([0, 1]);
    expect(server.tables['books'][0].cover).toContain('/object/authenticated/book-covers-private/covers/u1/b1.png');

    db.run(`UPDATE books SET private = 0, synced_at = NULL`);
    await backup.syncAll();
    expect(places()).toEqual([1, 0]);
    expect(server.tables['books'][0].cover).toContain('/object/public/book-covers/');
  });

  it('restores the cover of a private book', async () => {
    server.files['book-covers-private'].set('covers/u1/r1.png', new Blob(['secret']));
    const url = 'https://cdn.test/object/authenticated/book-covers-private/covers/u1/r1.png?v=1';
    server.tables['books'] = [{ ...remoteBook('r1'), private: 1, cover: url, cover_url: url }];
    await backup.restoreAll();
    expect(await covers.get('r1')?.text()).toBe('secret');
    expect(rows(`SELECT cover, cover_url FROM books`)).toEqual([['r1', url]]);
  });

  it('keeps the server cover when the upload fails, and retries later', async () => {
    server.tables['books'] = [{ ...remoteBook('b1'), cover: 'https://cdn.test/old.png' }];
    covers.set('c1', new Blob(['1'], { type: 'image/png' }));
    addBook('b1', 'c1');
    server.failUpload = true;
    await backup.syncAll();
    expect(server.tables['books'][0].cover).toBe('https://cdn.test/old.png');

    server.failUpload = false;
    await backup.syncAll();
    expect(server.tables['books'][0].cover).toContain('?v=c1');
    expect(rows(`SELECT COUNT(*) FROM books WHERE synced_at IS NULL`)).toEqual([[0]]);
  });

  it('sends again a row that was edited while it was being sent', async () => {
    addBook('b1');
    server.beforeUpsert = table => {
      if (table === 'books') db.run(`UPDATE books SET progress = 50, synced_at = NULL`);
      server.beforeUpsert = () => undefined;
    };
    await backup.syncAll();
    await backup.syncAll();
    expect(server.tables['books'][0].progress).toBe(50);
  });

  it('never runs two syncs at once and merges waiting ones', async () => {
    let active = 0, highest = 0, runs = 0;
    addBook('b1');
    server.beforeUpsert = async () => {
      runs++;
      highest = Math.max(highest, ++active);
      await new Promise(r => setTimeout(r, 10));
      active--;
      db.run(`UPDATE books SET synced_at = NULL, progress = progress + 1`);
    };
    const first = backup.syncAll();
    await new Promise(r => setTimeout(r, 5));
    await Promise.all([first, backup.syncAll(), backup.syncAll(), backup.syncAll()]);
    expect(highest).toBe(1);
    expect(runs).toBe(2);
  });

  it('continues syncing after a failed sync', async () => {
    addBook('b1');
    db.run(`INSERT INTO deletions VALUES ('sessions', 'x')`);
    server.failTable = 'sessions';
    await expectAsync(backup.syncAll()).toBeRejected();
    expect(rows(`SELECT COUNT(*) FROM deletions`)).toEqual([[1]]);
    server.failTable = '';
    await backup.syncAll();
    expect(onServer('books')).toEqual(['b1']);
    expect(rows(`SELECT COUNT(*) FROM deletions`)).toEqual([[0]]);
  });

  it('sends recorded deletions, including detached hashtags', async () => {
    addBook('b1');
    addBook('b2');
    addSession('s1', 'b1');
    addSession('s2', 'b2');
    await hashtags.syncBookHashtags('b1', '#one #two');
    await hashtags.syncBookHashtags('b2', '#one');
    await backup.syncAll();
    expect(onServer('book_hashtags').length).toBe(3);

    await hashtags.syncBookHashtags('b1', '#one');
    db.run(`DELETE FROM sessions WHERE book_id = 'b2'; DELETE FROM books WHERE id = 'b2'; INSERT INTO deletions VALUES ('books', 'b2');`);
    await backup.syncAll();

    expect(onServer('books')).toEqual(['b1']);
    expect(onServer('sessions')).toEqual(['s1']);
    expect(onServer('book_hashtags').length).toBe(1);
  });

  it('restores more rows than the server returns at once', async () => {
    addBook('local');
    db.run(`INSERT INTO deletions VALUES ('books', 'r1')`);
    server.tables['books'] = ['r1', 'r2', 'r3', 'r4', 'r5'].map(remoteBook);
    await backup.restoreAll();
    expect(rows(`SELECT id FROM books ORDER BY id`).flat()).toEqual(['r1', 'r2', 'r3', 'r4', 'r5']);
    expect(rows(`SELECT COUNT(*) FROM deletions`)).toEqual([[0]]);
    // the daily target is not on the server, so the local one stays
    expect(rows(`SELECT key FROM configs`)).toEqual([['dailyTargetSeconds']]);
  });

  it('leaves local data untouched when a restore fails', async () => {
    addBook('local');
    server.tables['books'] = [remoteBook('r1')];
    server.failTable = 'hashtags';
    await expectAsync(backup.restoreAll()).toBeRejected();
    server.failTable = '';
    server.tables['books'] = [{ ...remoteBook('r1'), title: null }]; // breaks NOT NULL while writing
    await expectAsync(backup.restoreAll()).toBeRejected();
    expect(rows(`SELECT id FROM books`)).toEqual([['local']]);
  });

  it('restores despite orphans and duplicate hashtags', async () => {
    server.tables['books'] = [remoteBook('r1')];
    server.tables['sessions'] = [{ id: 's1', user_id: 'u1', book_id: 'gone', from_page: 1, to_page: 2 }];
    server.tables['hashtags'] = ['h1', 'h2'].map(id => ({ id, user_id: 'u1', name: 'One', slug: 'one' }));
    server.tables['book_hashtags'] = [
      { id: 'l1', user_id: 'u1', book_id: 'r1', hashtag_id: 'h1' },
      { id: 'l2', user_id: 'u1', book_id: 'gone', hashtag_id: 'h1' },
    ];
    await backup.restoreAll();
    expect(rows(`SELECT COUNT(*) FROM sessions`)).toEqual([[0]]);
    expect(rows(`SELECT b.id, h.slug FROM book_hashtags l JOIN books b ON b.id = l.book_id JOIN hashtags h ON h.id = l.hashtag_id`))
      .toEqual([['r1', 'one']]);
  });

  it('does not wipe local data when the server is empty', async () => {
    addBook('local');
    await backup.restoreAll();
    expect(rows(`SELECT id FROM books`)).toEqual([['local']]);
  });

  const addNote = (id: string, book_id: string) => {
    addSession(`s-${id}`, book_id);
    db.run(`INSERT INTO notes (id, session_id, text, created_at, updated_at) VALUES (?, ?, ?, '2026-01-01', '2026-01-01')`, [id, `s-${id}`, id]);
  };

  it('backs up and restores notes, and deletes them with their session', async () => {
    addBook('b1');
    addBook('b2');
    addNote('n1', 'b1');
    addNote('n2', 'b2');
    await backup.syncAll();
    expect(onServer('notes')).toEqual(['n1', 'n2']);

    db.run(`DELETE FROM notes WHERE id = 'n2'; DELETE FROM sessions WHERE id = 's-n2'; INSERT INTO deletions VALUES ('sessions', 's-n2');`);
    await backup.syncAll();
    expect(onServer('notes')).toEqual(['n1']);

    db.run('DELETE FROM notes');
    await backup.restoreAll();
    expect(rows('SELECT id FROM notes')).toEqual([['n1']]);
  });

  it('restores notes from before they belonged to a session', async () => {
    const remoteSession = (id: string, day: string) => ({ id, user_id: 'u1', book_id: 'r1', from_page: 1, to_page: 2, start_time: `2026-01-${day}T00:00:00Z` });
    server.tables['books'] = [remoteBook('r1')];
    server.tables['sessions'] = [remoteSession('s1', '01'), remoteSession('s2', '05')];
    const old = { user_id: 'u1', kind: 'note', text: 'x', created_at: '2026', updated_at: '2026' };
    server.tables['notes'] = [
      { ...old, id: 'n1', book_id: 'r1', session_id: null }, { ...old, id: 'n2', book_id: 'r1', session_id: 's1', kind: 'quote' },
      { ...old, id: 'n3', session_id: 'gone' },
    ];
    await backup.restoreAll();
    expect(rows('SELECT id, session_id, text FROM notes ORDER BY id')).toEqual([['n1', 's2', 'x'], ['n2', 's1', '“x”']]);
  });

  it('keeps notes on the device while the server has no table for them', async () => {
    server.missingTable = 'notes';
    addBook('b1');
    addNote('n1', 'b1');
    db.run(`INSERT INTO deletions VALUES ('books', 'old')`);
    await backup.syncAll();
    expect(onServer('books')).toEqual(['b1']);
    expect(rows('SELECT COUNT(*) FROM notes WHERE synced_at IS NULL')).toEqual([[1]]);

    await backup.restoreAll();
    expect(rows('SELECT id FROM notes')).toEqual([['n1']]);

    server.missingTable = '';
    await backup.syncAll();
    expect(onServer('notes')).toEqual(['n1']);
  });
});
