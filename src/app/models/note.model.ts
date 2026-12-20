export type NoteKind = 'note' | 'quote';

/** Belongs to a reading session (progress), which knows the book and the pages. */
export interface Note {
    id: string;
    session_id: string;
    /** 'quote' is a passage from the book, 'note' the reader's own thought */
    kind: NoteKind;
    text: string;
    /** Only when the reader wants to point at one exact page */
    page: number | null;
    created_at: string;
    updated_at: string;
    synced_at?: string | null;
}

export interface NoteWithProgress extends Note {
    start_time: string;
    from_page: number;
    to_page: number;
    book_id: string;
    book_title: string;
    format: string;
}
