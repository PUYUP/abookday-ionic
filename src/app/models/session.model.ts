import { Session } from "../db/models/book.model";

export interface SessionListResponse {
    results: Session[];
    limit?: number;
    offset?: number;
    count?: number;
    hasMore?: boolean;
}

export interface SessionListFilter {
    limit?: number;
    offset?: number;
}