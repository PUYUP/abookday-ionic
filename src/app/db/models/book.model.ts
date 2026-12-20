import { HashtagWithCount } from "src/app/models/book.models";

export type BookStatus = 'pending' | 'reading' | 'finished';

export interface Book {
    readonly progress: number;
    readonly last_read_page: number;
    id: string;
    title: string;
    author?: string | null;
    cover?: string;
    cover_url?: string;
    type: string;
    format: string;
    pages: number;
    status: BookStatus;
    start_date: string;
    end_date: string;
    active: number;
    private?: number; // 1 = private, 0 = public
    progress_bar_color: string;
    last_read_date: string;
    last_session_id: string;
    seconds_read: number;
    synced_at?: string | null;
    hashtags?: string;
    hashtags_list?: HashtagWithCount[],
}

export interface Session {
    readonly book?: Book; // refer to book.id
    id: string;
    book_id: string; // refer to book.id
    from_page: number;
    to_page: number;
    start_time: string;
    end_time: string;
    seconds_read: number;
    target_seconds: number;
    synced_at?: string | null;
}