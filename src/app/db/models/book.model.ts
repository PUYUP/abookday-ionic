export type BookStatus = 'pending' | 'reading' | 'finished';

export interface Book {
    readonly id: number;
    readonly progress: number;
    readonly lastReadPage: number;
    title: string;
    cover?: string;
    coverUrl?: string; // not exist on db
    type: string;
    pages: number;
    status: BookStatus;
    startDate: string;
    endDate: string;
    active: number;
    progressBarColor: string;
    lastReadDate: string;
    lastSessionId: number;
    secondsRead: number;
}

export interface Session {
    readonly id?: number;
    book: number; // refer to book.id
    fromPage: number;
    toPage: number;
    startTime: string;
    endTime: string;
    secondsRead: number;
    targetSeconds: number;
}