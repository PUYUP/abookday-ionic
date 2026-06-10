import { SQLiteDBConnection } from '@capacitor-community/sqlite';
import { inject, Injectable } from '@angular/core';
import { Book } from '../db/models/book.model';
import { BehaviorSubject, Observable } from 'rxjs';
import { BookListFilter, BookListResponse } from '../models/book.models';
import { CoverDbService } from './cover-db.service';

@Injectable()
export class BookService {

    coverService = inject(CoverDbService);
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

        const book = bookResult.values ? bookResult.values[0] : null;
        if (book) {
            if (book.cover) {
                const cover = await this.coverService.getCover(book.cover);
                if (cover) {
                    return {
                        ...book,
                        coverUrl: URL.createObjectURL(cover),
                        progressBarColor: book.progressBarColor ?? '#dbeafe'
                    };
                }
            }
            return book;
        }

        return null;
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

        // getting cover from index db
        const coverPromises = results.map(async (book) => {
            if (book.cover) {
                const cover = await this.coverService.getCover(book.cover);
                if (cover) {
                    return {
                        ...book,
                        coverUrl: URL.createObjectURL(cover),
                        progressBarColor: book.progressBarColor ?? '#dbeafe'
                    };
                }
            }
            return book;
        });

        const bookResults = (await Promise.all(coverPromises)) as Book[];

        return {
            results: bookResults,
            limit,
            offset,
            count,
            hasMore: offset + bookResults.length < count,
        };
    }

    /**
     * Add book
     * 
     * @param data Book
     * @returns Promise<Book | null>
     */
    async addBook(data: Book): Promise<Book | null> {
        const { title, cover, type, pages, status, startDate, endDate, active, progressBarColor } = data;
        const sql = `INSERT INTO books (title, cover, type, pages, status, startDate, endDate, active, progressBarColor) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`;
        const result = await this.db.run(sql, [title, cover, type, pages, status, startDate, endDate, active, progressBarColor]);
        const book = await this.getBookById(Number(result.changes?.lastId));

        return book;
    }

    /**
     * Update book by id
     * 
     * @param id number
     * @param active number
     * @returns Promise<void>
     */
    async updateBookById(id: number, data: Partial<Book>): Promise<Book | null> {
        // Build dynamic SET clause based on provided fields
        const fields = Object.keys(data) as (keyof Book)[];

        if (fields.length === 0) {
            return this.getBookById(Number(id));
        }

        const setClauses = fields.map(field => `${field} = ?`).join(', ');
        const values = fields.map(field => data[field]);

        const sql = `UPDATE books SET ${setClauses} WHERE id = ?`;

        await this.db.run(sql, [...values, id]);
        return this.getBookById(Number(id));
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