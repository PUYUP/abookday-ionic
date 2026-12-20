import { TestBed } from '@angular/core/testing';
import { EntityUpgradeStatements } from '../db/upgrades/entity.upgrade.statements';
import { Book, Session } from '../db/models/book.model';
import { AppService } from './app.service';
import { BookService } from './book.service';
import { CoverDbService } from './cover-db.service';
import { HashtagService } from './hashtags.service';
import { SessionService } from './session.service';

// Global from sql.js, loaded through the test `scripts` in angular.json
declare const initSqlJs: (config: { locateFile: () => string }) => Promise<any>;

/** The parts of SQLiteDBConnection the services use, backed by a real in-memory SQLite. */
function createConnection(db: any): any {
  return {
    query: async (sql: string, values: unknown[] = []) => {
      const statement = db.prepare(sql);
      statement.bind(values);
      const rows = [];
      while (statement.step()) rows.push(statement.getAsObject());
      statement.free();
      return { values: rows };
    },
    run: async (sql: string, values: unknown[] = []) => db.run(sql, values),
    executeSet: async (set: { statement: string; values: unknown[] }[]) =>
      set.forEach(({ statement, values }) => db.run(statement, values)),
  };
}

const book = (changes: Partial<Book> = {}) => ({
  id: 'b1', title: 'Laskar Pelangi', type: 'fiction', format: 'paperback', pages: 100, cover: null,
  status: 'pending', start_date: '2026-01-01T00:00:00.000Z', end_date: null, active: 1,
  progress_bar_color: '#a7e6ff', hashtags: '', ...changes,
} as unknown as Book);

const session = (id: string, from_page: number, to_page: number, day: number, book_id = 'b1'): Session => ({
  id, book_id, from_page, to_page, seconds_read: 600, target_seconds: 2700,
  start_time: `2026-01-0${day}T05:00:00.000Z`, end_time: `2026-01-0${day}T05:10:00.000Z`,
});

describe('Book and session data (SQLite)', () => {
  let db: any;
  let books: BookService;
  let sessions: SessionService;
  let app: AppService;

  beforeEach(async () => {
    const SQL = await initSqlJs({ locateFile: () => '/assets/sql-wasm.wasm' });
    db = new SQL.Database();
    db.run('PRAGMA foreign_keys = ON;');
    new EntityUpgradeStatements().userUpgrades.forEach(u => u.statements.forEach(s => db.run(s)));

    TestBed.configureTestingModule({
      providers: [
        AppService, BookService, HashtagService, SessionService,
        { provide: CoverDbService, useValue: { getCoverWithFallback: async () => null } },
      ],
    });
    books = TestBed.inject(BookService);
    sessions = TestBed.inject(SessionService);
    app = TestBed.inject(AppService);
    const connection = createConnection(db);
    [books, sessions, app, TestBed.inject(HashtagService)].forEach(s => s.setDatabase(connection));
  });

  afterEach(() => db.close());

  it('stores format and private when adding a book', async () => {
    const result = await books.addBook(book({ format: 'audiobook', private: 1 }));
    expect(result).toEqual(jasmine.objectContaining({ format: 'audiobook', private: 1 }));
  });

  it('deletes the sessions of a deleted book only', async () => {
    await books.addBook(book());
    await books.addBook(book({ id: 'b2' }));
    await sessions.addSession(session('s1', 1, 10, 1));
    await sessions.addSession(session('s2', 1, 10, 1, 'b2'));

    await books.deleteBookById('b1');

    const left = db.exec('SELECT id FROM sessions')[0].values;
    expect(left).toEqual([['s2']]);
  });

  it('skips sessions whose book no longer exists', async () => {
    db.run(`INSERT INTO sessions (id, book_id, from_page, to_page) VALUES ('orphan', 'gone', 1, 2)`);
    const result = await sessions.loadSessions();
    expect(result.results).toEqual([]);
    expect(result.count).toBe(0);
  });

  it('recalculates book progress after a session is deleted', async () => {
    await books.addBook(book());
    await sessions.addSession(session('s1', 1, 40, 1));
    await sessions.addSession(session('s2', 41, 100, 2));
    expect((await books.getBookById('b1'))?.status).toBe('finished');

    const afterFirst = await sessions.deleteSessionById('s2');
    expect(afterFirst).toEqual(jasmine.objectContaining({
      last_read_page: 40, progress: 40, seconds_read: 600, status: 'reading', last_session_id: 's1',
    }));

    const afterLast = await sessions.deleteSessionById('s1');
    expect(afterLast).toEqual(jasmine.objectContaining({
      last_read_page: 0, progress: 0, seconds_read: 0, status: 'pending', last_session_id: null,
    }));
  });

  it('recalculates book progress after a session is edited', async () => {
    await books.addBook(book());
    await sessions.addSession(session('s1', 1, 40, 1));

    const result = await sessions.updateSessionById('s1', { to_page: 50, seconds_read: 900 });

    expect(result?.book).toEqual(jasmine.objectContaining({ last_read_page: 50, progress: 50, seconds_read: 900 }));
  });

  it('counts only sessions from the requested local day', async () => {
    await books.addBook(book());
    // 00:30 and 23:30 local on Jan 5 fall on different UTC days in most timezones
    const times = [new Date(2026, 0, 5, 0, 30), new Date(2026, 0, 5, 23, 30), new Date(2026, 0, 4, 12), new Date(2026, 0, 6, 12)];
    for (const [i, time] of times.entries()) {
      await sessions.addSession({ ...session(`s${i}`, i * 10 + 1, i * 10 + 10, 1), start_time: time.toISOString() });
    }

    const result = await app.loadAppData('2026-01-05', '2026-01-05');

    expect(result.todaySecondsRead).toBe(1200);
    expect(result.totalSecondsRead).toBe(2400);
  });
});
