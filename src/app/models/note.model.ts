/** A thought or passage to remember. Belongs to a reading session (progress), which knows the book and the pages. */
export interface Note {
    id: string;
    session_id: string;
    text: string;
    /** Only on older notes; the pages of the session are enough */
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
