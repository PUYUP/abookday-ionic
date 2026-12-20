import { TestBed } from '@angular/core/testing';
import { createConnection, createTestDatabase, migrate } from '../testing/sqlite';
import { BackupService } from './backup.service';
import { NoteService } from './note.service';

describe('NoteService', () => {
  let db: any;
  let notes: NoteService;
  let autoSync: jasmine.Spy;

  beforeEach(async () => {
    db = await createTestDatabase();
    for (const [id, title] of [['b1', 'Dune'], ['b2', '100% Manusia']]) {
      db.run(`INSERT INTO books (id, title, type, pages, status, start_date) VALUES (?, ?, 'fiction', 100, 'reading', '2026-01-01')`, [id, title]);
      db.run(`INSERT INTO sessions (id, book_id, from_page, to_page, start_time) VALUES (?, ?, 1, 9, '2026-01-02T10:00:00Z')`, ['s-' + id, id]);
    }
    autoSync = jasmine.createSpy('autoSync').and.resolveTo();
    TestBed.configureTestingModule({ providers: [{ provide: BackupService, useValue: { autoSync } }] });
    notes = TestBed.inject(NoteService);
    notes.setDatabase(createConnection(db));
  });

  afterEach(() => db.close());

  it('adds, edits and deletes a note, and syncs each change', async () => {
    const note = await notes.add({ session_id: 's-b1', kind: 'quote', text: '  Fear is the mind-killer. ', page: 12 });
    expect((await notes.list())[0]).toEqual(jasmine.objectContaining({ text: 'Fear is the mind-killer.', page: 12, book_title: 'Dune', book_id: 'b1', to_page: 9 }));

    db.run(`UPDATE notes SET synced_at = '2026-01-01'`);
    await notes.update(note.id, { kind: 'note', text: 'Changed', page: null });
    expect((await notes.list())[0]).toEqual(jasmine.objectContaining({ kind: 'note', text: 'Changed', page: null, synced_at: null }));

    await notes.delete(note.id);
    expect(await notes.list()).toEqual([]);
    expect(db.exec('SELECT * FROM deletions')[0].values).toEqual([['notes', note.id]]);
    expect(autoSync).toHaveBeenCalledTimes(3);
  });

  it('filters by book and searches text and titles literally', async () => {
    await notes.add({ session_id: 's-b1', kind: 'note', text: 'The desert' });
    await notes.add({ session_id: 's-b2', kind: 'note', text: 'Something else' });
    const texts = async (filter: object) => (await notes.list(filter)).map(n => n.text);
    expect(await texts({ book_id: 'b1' })).toEqual(['The desert']);
    expect(await texts({ search: 'DESERT' })).toEqual(['The desert']);
    expect(await texts({ search: '%' })).toEqual(['Something else']);
    expect(await texts({ search: "it's" })).toEqual([]);
  });
});

describe('moving notes to sessions (version 14)', () => {
  it('keeps every note and gives it the nearest session', async () => {
    const db = await createTestDatabase(13);
    const run = (sql: string) => db.run(sql);
    for (const id of ['b1', 'empty']) {
      run(`INSERT INTO books (id, title, type, pages, status, start_date) VALUES ('${id}', '${id}', 'fiction', 100, 'reading', '2026-01-01')`);
    }
    for (const day of ['05', '10', '20']) {
      run(`INSERT INTO sessions (id, book_id, from_page, to_page, start_time) VALUES ('s${day}', 'b1', 1, 9, '2026-01-${day}T10:00:00.000Z')`);
    }
    const note = (id: string, book: string, day: string, session: string | null = null, page: number | null = null) => db.run(
      `INSERT INTO notes (id, book_id, session_id, text, page, created_at, updated_at, synced_at) VALUES (?, ?, ?, ?, ?, ?, ?, '2026-01-30')`,
      [id, book, session, id, page, `2026-01-${day}T12:00:00.000Z`, `2026-01-${day}T12:00:00.000Z`]
    );
    note('own', 'b1', '20', 's05');
    note('between', 'b1', '12');
    note('early', 'b1', '01');
    note('deleted-session', 'b1', '25', 'gone');
    note('no-session', 'empty', '03', null, 7);
    note('no-session-2', 'empty', '04');

    migrate(db, 13);

    const rows = db.exec('SELECT n.id, n.session_id, n.synced_at FROM notes n ORDER BY n.id')[0].values;
    expect(rows).toEqual([
      ['between', 's10', null], ['deleted-session', 's20', null], ['early', 's05', null],
      ['no-session', 'no-session', null], ['no-session-2', 'no-session', null], ['own', 's05', null],
    ]);
    expect(db.exec(`SELECT book_id, to_page, seconds_read FROM sessions WHERE id = 'no-session'`)[0].values).toEqual([['empty', 7, 0]]);
    expect(db.exec('PRAGMA table_info(notes)')[0].values.map((column: any[]) => column[1])).not.toContain('book_id');
    db.close();
  });
});
