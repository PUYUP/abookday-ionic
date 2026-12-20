export type NoteKind = 'note' | 'quote';

export interface Note {
    id: string;
    book_id: string;
    session_id: string | null;
    /** 'quote' is a passage from the book, 'note' the reader's own thought */
    kind: NoteKind;
    text: string;
    page: number | null;
    created_at: string;
    updated_at: string;
    synced_at?: string | null;
}

export interface NoteWithBook extends Note {
    book_title: string;
}
