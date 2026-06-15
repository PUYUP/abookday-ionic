export interface AppResponse {
    totalSecondsRead: number;
    totalBooksCompleted: number;
    totalBooksReading: number;
    totalBooksPending: number;
    todaySecondsRead: number;
}

export interface Profile {
    display_name: string;
    username: string;
    bio: string;
}