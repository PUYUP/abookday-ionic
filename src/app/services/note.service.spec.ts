import { TestBed } from '@angular/core/testing';
import { createConnection, createTestDatabase } from '../testing/sqlite';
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
    }
    autoSync = jasmine.createSpy('autoSync').and.resolveTo();
    TestBed.configureTestingModule({ providers: [{ provide: BackupService, useValue: { autoSync } }] });
    notes = TestBed.inject(NoteService);
    notes.setDatabase(createConnection(db));
  });

  afterEach(() => db.close());

  it('adds, edits and deletes a note, and syncs each change', async () => {
    const note = await notes.add({ book_id: 'b1', kind: 'quote', text: '  Fear is the mind-killer. ', page: 12 });
    expect((await notes.list())[0]).toEqual(jasmine.objectContaining({ text: 'Fear is the mind-killer.', page: 12, book_title: 'Dune' }));

    db.run(`UPDATE notes SET synced_at = '2026-01-01'`);
    await notes.update(note.id, { kind: 'note', text: 'Changed', page: null });
    expect((await notes.list())[0]).toEqual(jasmine.objectContaining({ kind: 'note', text: 'Changed', page: null, synced_at: null }));

    await notes.delete(note.id);
    expect(await notes.list()).toEqual([]);
    expect(db.exec('SELECT * FROM deletions')[0].values).toEqual([['notes', note.id]]);
    expect(autoSync).toHaveBeenCalledTimes(3);
  });

  it('filters by book and searches text and titles literally', async () => {
    await notes.add({ book_id: 'b1', kind: 'note', text: 'The desert' });
    await notes.add({ book_id: 'b2', kind: 'note', text: 'Something else' });
    const texts = async (filter: object) => (await notes.list(filter)).map(n => n.text);
    expect(await texts({ book_id: 'b1' })).toEqual(['The desert']);
    expect(await texts({ search: 'DESERT' })).toEqual(['The desert']);
    expect(await texts({ search: '%' })).toEqual(['Something else']);
    expect(await texts({ search: "it's" })).toEqual([]);
  });
});
