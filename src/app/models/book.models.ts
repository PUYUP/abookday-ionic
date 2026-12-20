import { Book } from "../db/models/book.model";

export interface BookStats {
    id: string;
    cover_url: string;
    percentage: number;
    barColor: string;
}

export interface SessionDetail extends BookStats {
    title: string;
    author?: string;
    start_time: Date;
    end_time: Date;
    seconds_read: number; // always in seconds
    from_page: number;
    to_page: number;
}

export interface StreakDay {
    date: Date;
    day: string;
    dayName: string;
    progress: number;
    completed: boolean;
    seconds_read: number;
}

export interface BookListResponse {
    results: Book[];
    limit?: number;
    offset?: number;
    count?: number;
    hasMore?: boolean;
}

export interface BookListFilter {
    limit?: number;
    offset?: number;
    hashtags?: string[];
}

/** null means the reader did not say it */
export interface BookGPTResponse {
    title: string | null;
    reading_time_minutes: number | null;
    from_page: number | null;
    to_page: number | null;
    pages_read: number | null;
    /** 'quote' when the reader recited a passage */
    note: { kind: 'note' | 'quote'; text: string } | null;
}

export const BOOK_FORMATS = [
    'paperback',
    'hardcover',
    'ebook',
    'audiobook',
    'comic',
    'magazine',
    'webnovel',
    'pdf',
    'other',
] as const;

export type BookFormat = typeof BOOK_FORMATS[number];

export const BOOK_FORMAT_OPTIONS = [
    {
        value: 'audiobook',
        label: 'Audiobook',
        description: 'Audio version of a book',
    },
    {
        value: 'comic',
        label: 'Comic',
        description: 'Digital or printed comic',
    },
    {
        value: 'ebook',
        label: 'E-book',
        description: 'Digital book',
    },
    {
        value: 'hardcover',
        label: 'Hardcover',
        description: 'Printed book with a hard cover',
    },
    {
        value: 'softcover',
        label: 'Softcover',
        description: 'Printed book with a soft cover',
    },
    {
        value: 'magazine',
        label: 'Magazine',
        description: 'Periodical publication',
    },
    {
        value: 'paperback',
        label: 'Paperback',
        description: 'Printed book with a soft cover',
    },
    {
        value: 'pdf',
        label: 'PDF',
        description: 'PDF document',
    },
    {
        value: 'webnovel',
        label: 'Web Novel',
        description: 'Novel published online',
    },
    {
        value: 'other',
        label: 'Other',
        description: 'Other format',
    },
] as const;

export interface Hashtag {
    id: string;
    name: string;
    slug: string;
    created_at: string;
    updated_at: string;
    synced_at: string | null;
}

export interface BookHashtag {
    id: string;
    book_id: string;
    hashtag_id: string;
    created_at: string;
    synced_at: string | null;
}

export interface HashtagWithCount extends Hashtag {
    book_count: number;
}

export interface HashtagFilter {
    limit: number;
    offset: number;
    orderBy?: 'name' | 'book_count';
    orderDir?: 'ASC' | 'DESC';
}

export interface HashtagListResponse {
    results: HashtagWithCount[];
    limit?: number;
    offset?: number;
    count?: number;
    hasMore?: boolean;
}