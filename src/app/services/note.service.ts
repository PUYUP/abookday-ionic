import { inject, Injectable } from '@angular/core';
import { SQLiteDBConnection } from '@capacitor-community/sqlite';
import { recordDeletion } from '../db/deletions';
import { Note, NoteWithProgress } from '../models/note.model';
import { BackupService } from './backup.service';

export interface NoteInput {
    session_id: string;
    text: string;
}

@Injectable({ providedIn: 'root' })
export class NoteService {

    private backup = inject(BackupService);
    private db!: SQLiteDBConnection;

    setDatabase(db: SQLiteDBConnection): void {
        this.db = db;
    }

    /** Newest reading first. `search` looks in the text and the book title. */
    async list(filter: { book_id?: string | null; session_id?: string; search?: string; limit?: number } = {}): Promise<NoteWithProgress[]> {
        const { book_id, session_id, search, limit = 200 } = filter;
        const where: string[] = [];
        const values: unknown[] = [];
        if (book_id) {
            where.push('s.book_id = ?');
            values.push(book_id);
        }
        if (session_id) {
            where.push('n.session_id = ?');
            values.push(session_id);
        }
        if (search?.trim()) {
            // escape the wildcards of LIKE
            const pattern = `%${search.trim().replace(/[\\%_]/g, '\\$&')}%`;
            where.push(`(n.text LIKE ? ESCAPE '\\' OR b.title LIKE ? ESCAPE '\\')`);
            values.push(pattern, pattern);
        }
        const result = await this.db.query(
            `SELECT n.*, s.start_time, s.from_page, s.to_page, s.book_id, b.title AS book_title, b.format
             FROM notes n
             INNER JOIN sessions s ON s.id = n.session_id
             INNER JOIN books b ON b.id = s.book_id
             ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
             ORDER BY s.start_time DESC, n.created_at DESC
             LIMIT ?`,
            [...values, limit]
        );
        return result.values ?? [];
    }

    async add(input: NoteInput): Promise<Note> {
        const now = new Date().toISOString();
        const note: Note = {
            id: crypto.randomUUID(),
            session_id: input.session_id,
            text: input.text.trim(),
            page: null,
            created_at: now,
            updated_at: now,
        };
        await this.db.run(
            `INSERT INTO notes (id, session_id, text, page, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
            [note.id, note.session_id, note.text, note.page, now, now]
        );
        this.backup.autoSync();
        return note;
    }

    async update(id: string, text: string): Promise<void> {
        await this.db.run(
            `UPDATE notes SET text = ?, updated_at = ?, synced_at = NULL WHERE id = ?`,
            [text.trim(), new Date().toISOString(), id]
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
