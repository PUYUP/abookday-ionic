import { Book } from "../db/models/book.model";

export interface BookStats {
    readonly id: number;
    coverUrl: string;
    percentage: number;
    barColor: string;
}

export interface SessionDetail extends BookStats {
    title: string;
    author?: string;
    startTime: Date;
    endTime: Date;
    secondsRead: number; // always in seconds
    fromPage: number;
    toPage: number;
}

export interface StreakDay {
    date: Date;
    day: string;
    dayName: string;
    progress: number;
    completed: boolean;
    secondsRead: number;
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
}

export interface BookGPTResponse {
    title: string;
    reading_time_minutes: number;
    from_page: number;
    to_page: number;
}