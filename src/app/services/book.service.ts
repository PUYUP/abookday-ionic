import { SQLiteDBConnection } from '@capacitor-community/sqlite';
import { Injectable } from '@angular/core';
import { Book } from '../db/models/book.model';
import { BehaviorSubject, Observable } from 'rxjs';
import { BookListFilter, BookListResponse } from '../models/book.models';

@Injectable()
export class BookService {
    public bookList: BehaviorSubject<Book[]> = new BehaviorSubject<Book[]>([]);
    private isBookReady: BehaviorSubject<boolean> = new BehaviorSubject(false);
    private db!: SQLiteDBConnection;

    // Dipanggil oleh StorageService setelah DB siap
    setDatabase(db: SQLiteDBConnection): void {
        this.db = db;
    }

    bookState(): Observable<boolean> {
        return this.isBookReady.asObservable();
    }

    fetchBooks(): Observable<Book[]> {
        return this.bookList.asObservable();
    }

    async getBooks(): Promise<void> {
        await this.loadBooks();
        this.isBookReady.next(true);
    }

    /**
     * Get book by id
     * 
     * @param id number
     * @returns Promise<Book | null>
     */
    async getBookById(id: number): Promise<Book | null> {
        const bookResult = await this.db.query(
            'SELECT * FROM books WHERE id = ?',
            [id]
        );

        return bookResult.values ? bookResult.values[0] : null;
    }

    /**
     * Get books with filter params
     * 
     * @param params BookList Filter
     * @returns Promise<BookListResponse>
     */
    async loadBooks(params?: BookListFilter): Promise<BookListResponse> {
        const { limit = 10, offset = 0 } = params || {};

        const result = await this.db.query(
            'SELECT * FROM books ORDER BY startDate DESC LIMIT ? OFFSET ?;',
            [limit, offset]
        );

        const countResult = await this.db.query(
            'SELECT COUNT(*) as total FROM books;'
        );

        const results = (result.values ?? []) as Book[];
        const count = countResult.values?.[0]?.total ?? 0;

        return {
            results,
            limit,
            offset,
            count,
            hasMore: offset + results.length < count,
        };
    }

    /**
     * Add book
     * 
     * @param data Book
     * @returns Promise<Book | null>
     */
    async addBook(data: Book): Promise<Book | null> {
        const { title, coverUrl, type, pages, status, startDate, endDate, active } = data;
        const sql = `INSERT INTO books (title, coverUrl, type, pages, status, startDate, endDate, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?);`;
        const result = await this.db.run(sql, [title, coverUrl, type, pages, status, startDate, endDate, active]);
        return this.getBookById(Number(result.changes?.lastId));
    }

    /**
     * Update book by id
     * 
     * @param id string
     * @param active number
     * @returns Promise<void>
     */
    async updateBookById(id: string, active: number): Promise<void> {
        const sql = `UPDATE books SET active = ? WHERE id = ?`;
        await this.db.run(sql, [active, id]);
        await this.getBooks();
    }

    /**
     * Delete book by id
     * 
     * @param id string
     * @returns Promise<void>
     */
    async deleteBookById(id: string): Promise<void> {
        const sql = `DELETE FROM books WHERE id = ?`;
        await this.db.run(sql, [id]);
        await this.getBooks();
    }
}