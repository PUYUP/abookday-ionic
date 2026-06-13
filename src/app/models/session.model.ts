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

export interface DayStreak {
    date: string;           // 'YYYY-MM-DD'
    dayName: string;        // 'eee'
    secondsRead: number;
    targetSeconds: number;
    percentage: number;     // 0–100
    achieved: boolean;      // true jika percentage >= 100
}

export interface StreakResult {
    days: DayStreak[];
    currentStreak: number;  // hari berturut-turut terhitung dari hari ini ke belakang
    longestStreak: number;  // streak terpanjang dalam rentang
    totalAchieved: number;  // jumlah hari yang achieved dalam rentang
}