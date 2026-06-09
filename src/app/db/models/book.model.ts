export type BookStatus = 'pending' | 'reading' | 'finished';

export interface Book {
    readonly id: number;
    title: string;
    coverUrl?: string;
    type: string;
    pages: number;
    status: BookStatus;
    startDate: string;
    endDate: string;
    active: number;
}

export interface Session {
    readonly id: number;
    book: number; // refer to book.id
    fromPage: number;
    toPage: number;
    startTime: string;
    endTime: string;
    secondsRead: number;
}