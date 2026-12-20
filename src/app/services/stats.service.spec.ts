import { TestBed } from '@angular/core/testing';
import { toLocalDate } from '../utils/dates';
import { createConnection, createTestDatabase } from '../testing/sqlite';
import { StatsService } from './stats.service';

describe('StatsService', () => {
  let db: any;
  let stats: StatsService;
  let count = 0;

  const addBook = (id: string, changes: Record<string, unknown> = {}) => {
    const row: Record<string, unknown> = { id, title: id, type: 'fiction', pages: 100, status: 'reading', start_date: '2026-01-01', format: 'paperback', ...changes };
    db.run(`INSERT INTO books (${Object.keys(row)}) VALUES (${Object.keys(row).map(() => '?')})`, Object.values(row));
  };
  const addSession = (book: string, time: Date, from: number, to: number, seconds = 600) => db.run(
    `INSERT INTO sessions (id, book_id, from_page, to_page, start_time, seconds_read) VALUES (?, ?, ?, ?, ?, ?)`,
    [`s${count++}`, book, from, to, time.toISOString(), seconds]
  );

  beforeEach(async () => {
    db = await createTestDatabase();
    stats = TestBed.inject(StatsService);
    stats.setDatabase(createConnection(db));
  });
  afterEach(() => db.close());

  it('adds up a year by local month, without audiobook seconds as pages', async () => {
    addBook('done', { status: 'finished' });
    addBook('audio', { format: 'audiobook', pages: 7200 });
    addSession('done', new Date(2025, 11, 31, 23, 50), 1, 10);
    addSession('done', new Date(2026, 0, 1, 0, 10), 11, 20);
    addSession('done', new Date(2026, 1, 3, 12), 21, 100, 1200);
    addSession('audio', new Date(2026, 1, 3, 20), 0, 1800, 1800);
    addSession('gone', new Date(2026, 1, 4), 1, 50);

    const year = await stats.year(2026);

    expect(year.months[0]).toEqual({ seconds: 600, pages: 10 });
    expect(year.months[1]).toEqual({ seconds: 3000, pages: 80 });
    expect([year.seconds, year.pages, year.readingDays]).toEqual([3600, 90, 2]);
    expect(year.finishedBooks).toEqual([{ id: 'done', title: 'done' }]);
    expect((await stats.year(2025)).finishedBooks).toEqual([]);
    expect(await stats.firstYear()).toBe(2025);
  });

  it('estimates the end at the pace of the reader, only when that is honest', async () => {
    const now = new Date(2026, 5, 20, 12);
    const day = (n: number) => new Date(2026, 5, n, 9);
    addBook('steady', { last_read_page: 20 });
    addSession('steady', day(11), 1, 10);
    addSession('steady', day(18), 11, 20);
    // 20 pages in 10 days, 80 left
    expect(toLocalDate((await stats.finishEstimate('steady', now))!)).toBe('2026-07-30');

    addBook('once', { last_read_page: 20 });
    addSession('once', day(18), 1, 20);
    expect(await stats.finishEstimate('once', now)).toBeNull();

    expect(await stats.finishEstimate('steady', new Date(2026, 7, 1))).toBeNull(); // resting
    addBook('slow', { last_read_page: 2 });
    addSession('slow', day(1), 1, 1);
    addSession('slow', day(18), 2, 2);
    expect(await stats.finishEstimate('slow', now)).toBeNull(); // years away
  });
});
