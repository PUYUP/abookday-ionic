import { inject, Injectable } from '@angular/core';
import { SQLiteDBConnection } from '@capacitor-community/sqlite';
import { recordDeletion } from '../db/deletions';
import { Note, NoteKind, NoteWithBook } from '../models/note.model';
import { BackupService } from './backup.service';

export interface NoteInput {
    book_id: string;
    kind: NoteKind;
    text: string;
    page?: number | null;
    session_id?: string | null;
}

@Injectable({ providedIn: 'root' })
export class NoteService {

    private backup = inject(BackupService);
    private db!: SQLiteDBConnection;

    setDatabase(db: SQLiteDBConnection): void {
        this.db = db;
    }

    /** Newest first. `search` looks in the text and the book title. */
    async list(filter: { book_id?: string | null; search?: string; limit?: number } = {}): Promise<NoteWithBook[]> {
        const { book_id, search, limit = 200 } = filter;
        const where: string[] = [];
        const values: unknown[] = [];
        if (book_id) {
            where.push('n.book_id = ?');
            values.push(book_id);
        }
        if (search?.trim()) {
            // escape the wildcards of LIKE
            const pattern = `%${search.trim().replace(/[\\%_]/g, '\\$&')}%`;
            where.push(`(n.text LIKE ? ESCAPE '\\' OR b.title LIKE ? ESCAPE '\\')`);
            values.push(pattern, pattern);
        }
        const result = await this.db.query(
            `SELECT n.*, b.title AS book_title
             FROM notes n INNER JOIN books b ON b.id = n.book_id
             ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
             ORDER BY n.created_at DESC
             LIMIT ?`,
            [...values, limit]
        );
        return result.values ?? [];
    }

    async add(input: NoteInput): Promise<Note> {
        const now = new Date().toISOString();
        const note: Note = {
            id: crypto.randomUUID(),
            book_id: input.book_id,
            session_id: input.session_id ?? null,
            kind: input.kind,
            text: input.text.trim(),
            page: input.page ?? null,
            created_at: now,
            updated_at: now,
        };
        await this.db.run(
            `INSERT INTO notes (id, book_id, session_id, kind, text, page, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [note.id, note.book_id, note.session_id, note.kind, note.text, note.page, now, now]
        );
        this.backup.autoSync();
        return note;
    }

    async update(id: string, changes: Pick<NoteInput, 'kind' | 'text' | 'page'>): Promise<void> {
        await this.db.run(
            `UPDATE notes SET kind = ?, text = ?, page = ?, updated_at = ?, synced_at = NULL WHERE id = ?`,
            [changes.kind, changes.text.trim(), changes.page ?? null, new Date().toISOString(), id]
        );
        this.backup.autoSync();
    }

    async delete(id: string): Promise<void> {
        await this.db.executeSet([
            { statement: `DELETE FROM notes WHERE id = ?`, values: [id] },
            recordDeletion('notes', id),
        ]);
        this.backup.autoSync();
    }
}
