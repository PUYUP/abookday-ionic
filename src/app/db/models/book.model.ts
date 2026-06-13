export type BookStatus = 'pending' | 'reading' | 'finished';

export interface Book {
    readonly id: number;
    readonly progress: number;
    readonly last_read_page: number;
    title: string;
    cover?: string;
    coverUrl?: string; // not exist on db
    type: string;
    pages: number;
    status: BookStatus;
    start_date: string;
    end_date: string;
    active: number;
    progress_bar_color: string;
    last_read_date: string;
    last_session_id: number;
    seconds_read: number;
}

export interface Session {
    readonly id?: number;
    book: number; // refer to book.id
    from_page: number;
    to_page: number;
    start_time: string;
    end_time: string;
    seconds_read: number;
    target_seconds: number;
}