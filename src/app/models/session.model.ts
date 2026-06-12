import { Book, Session } from "../db/models/book.model";

export type SessionResponse = Omit<Session, 'book'> & { book: Book };

export interface SessionListResponse {
    results: SessionResponse[];
    limit?: number;
    offset?: number;
    count?: number;
    hasMore?: boolean;
}

export interface SessionListFilter {
    limit?: number;
    offset?: number;
    book?: number;
    month?: number;
    year?: number;
    orderBy?: 'startTime' | 'endTime' | 'secondsRead' | 'id';
    orderDir?: 'ASC' | 'DESC' | 'asc' | 'desc';
}