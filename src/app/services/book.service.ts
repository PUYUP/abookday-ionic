import { DBSQLiteValues, SQLiteDBConnection } from '@capacitor-community/sqlite';
import { inject, Injectable } from '@angular/core';
import { Book } from '../db/models/book.model';
import { BehaviorSubject, Observable } from 'rxjs';
import { BookListFilter, BookListResponse } from '../models/book.models';
import { CoverDbService } from './cover-db.service';
import { HashtagService } from './hashtags.service';

export const BOOK_STATUS = {
    READING: 'reading',
    PAUSED: 'paused',
    FINISH: 'finish',
} as const;

export const BOOK_PROGRESS = {
    FINISH: 100,
} as const;

@Injectable()
export class BookService {

    coverService = inject(CoverDbService);
    hashtagService = inject(HashtagService);

    public bookList: BehaviorSubject<Book[]> = new BehaviorSubject<Book[]>([]);
    private isBookReady: BehaviorSubject<boolean> = new BehaviorSubject(false);
    private db!: SQLiteDBConnection;

    private readonly finishedCondition = `
        (
            LOWER(status) = LOWER(?)
            OR progress >= ?
        )
    `;

    private readonly unfinishedCondition = `
        (
            LOWER(status) != LOWER(?)
            AND progress < ?
        )
    `;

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
     * @param id string
     * @returns Promise<Book | null>
     */
    async getBookById(id: string): Promise<Book | null> {
        const bookResult = await this.db.query(
            'SELECT * FROM books WHERE id = ?',
            [id]
        );

        const book = bookResult.values ? bookResult.values[0] : null;
        if (book) {
            // hashtags
            const hashtags = await this.hashtagService.getHashtagsByBookId(book.id);
            book.hashtags_list = hashtags;

            if (book.cover) {
                return {
                    ...book,
                    cover_url: await this.coverService.getCoverWithFallback(book.cover, book.cover_url),
                    progress_bar_color: book.progress_bar_color ?? '#dbeafe'
                };
            }


            return book;
        }

        return null;
    }

    /**
     * Find book by title
     * 
     * @param title string
     * @returns Promise<Book | null>
     */
    async findBooksByTitle(title: string): Promise<BookListResponse> {
        const words = title.trim().split(/\s+/).filter(w => w.length > 2);

        if (words.length === 0) {
            return {
                results: [],
                limit: 0,
                offset: 0,
                count: 0,
                hasMore: false,
            };
        };

        const conditions = words.map(() => 'title LIKE ?').join(' OR ');
        const params = words.map(w => `%${w}%`);

        const bookResult = await this.db.query(
            `SELECT *, 
            (${words.map(() => 'CASE WHEN title LIKE ? THEN 1 ELSE 0 END').join(' + ')}) AS match_score
            FROM books 
            WHERE ${conditions}
            ORDER BY match_score DESC`,
            [...params, ...params] // params duplikat: 1x WHERE, 1x match_score
        );

        const books = bookResult.values ? bookResult.values : [];

        const coverPromises = books.map(async (book) => {
            if (book.cover) {
                return {
                    ...book,
                    cover_url: await this.coverService.getCoverWithFallback(book.cover, book.cover_url),
                    progress_bar_color: book.progress_bar_color ?? '#dbeafe'
                };
            }
            return book;
        });

        const bookResults = (await Promise.all(coverPromises)) as Book[];

        return {
            results: bookResults,
            limit: 0,
            offset: 0,
            count: bookResults.length,
            hasMore: false,
        };
    }

    /**
     * Get books with filter params
     * 
     * @param params BookList Filter
     * @returns Promise<BookListResponse>
     */
    async loadBooks(params?: BookListFilter): Promise<BookListResponse> {
        const { limit = 10, offset = 0, hashtags } = params || {};

        const hasHashtagFilter = hashtags && hashtags.length > 0;

        const whereClause = hasHashtagFilter
            ? `WHERE b.id IN (
               SELECT bh.book_id
               FROM book_hashtags bh
               INNER JOIN hashtags h ON h.id = bh.hashtag_id
               WHERE h.slug IN (${hashtags.map(() => '?').join(', ')})
           )`
            : '';

        const filterValues = hasHashtagFilter ? hashtags : [];

        const result = await this.db.query(
            `SELECT b.*
         FROM books b
         ${whereClause}
         ORDER BY b.start_date DESC
         LIMIT ? OFFSET ?`,
            [...filterValues, limit, offset]
        );

        const countResult = await this.db.query(
            `SELECT COUNT(*) as total
         FROM books b
         ${whereClause}`,
            filterValues
        );

        const results = (result.values ?? []) as Book[];
        const count = countResult.values?.[0]?.total ?? 0;

        const coverPromises = results.map(async (book) => {
            if (book.cover) {
                return {
                    ...book,
                    cover_url: await this.coverService.getCoverWithFallback(book.cover, book.cover_url),
                    progress_bar_color: book.progress_bar_color ?? '#dbeafe',
                };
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
     * Get unfinished books
     */
    async loadUnfinishedBooks(
        params?: BookListFilter
    ): Promise<BookListResponse> {
        const { limit = 10, offset = 0 } = params || {};

        const result = await this.db.query(
            `
            SELECT *
            FROM books
            WHERE ${this.unfinishedCondition}
            AND active = 1
            ORDER BY start_date DESC
            LIMIT ? OFFSET ?;
            `,
            [
                BOOK_STATUS.FINISH,
                BOOK_PROGRESS.FINISH,
                limit,
                offset
            ]
        );

        const countResult = await this.db.query(
            `
            SELECT COUNT(*) as total
            FROM books
            WHERE ${this.unfinishedCondition}
            AND active = 1;
            `,
            [
                BOOK_STATUS.FINISH,
                BOOK_PROGRESS.FINISH
            ]
        );

        return this.mapBookListResponse(
            result,
            countResult,
            limit,
            offset
        );
    }

    private async mapBookListResponse(
        result: DBSQLiteValues,
        countResult: DBSQLiteValues,
        limit: number,
        offset: number
    ): Promise<BookListResponse> {

        const results = (result.values ?? []) as Book[];
        const count = countResult.values?.[0]?.total ?? 0;

        const coverPromises = results.map(async (book) => {
            if (book.cover) {
                return {
                    ...book,
                    cover_url: await this.coverService.getCoverWithFallback(book.cover, book.cover_url),
                    progress_bar_color: book.progress_bar_color ?? '#dbeafe'
                };
            }

            return {
                ...book,
                progress_bar_color:
                    book.progress_bar_color ?? '#dbeafe'
            };
        });

        const bookResults = await Promise.all(coverPromises);

        return {
            results: bookResults as Book[],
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
        const { id, title, cover, type, pages, status, start_date, end_date, active, progress_bar_color, hashtags } = data;
        const format = data.format || 'paperback';
        const isPrivate = data.private ? 1 : 0;
        const sql = `INSERT INTO books (id, title, cover, type, pages, status, start_date, end_date, active, progress_bar_color, hashtags, format, private) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`;
        await this.db.run(sql, [id, title, cover, type, pages, status, start_date, end_date, active, progress_bar_color, hashtags, format, isPrivate]);
        const book = await this.getBookById(id);

        // sync hashtags
        if (hashtags) {
            await this.hashtagService.syncBookHashtags(id, hashtags);
        }

        return book;
    }

    /**
     * Update book by id
     * 
     * @param id string
     * @param data Partial<Book>
     * @returns Promise<Book | null>
     */
    async updateBookById(id: string, data: Partial<Book>): Promise<Book | null> {
        data = {
            ...data,
            synced_at: null,
        }

        const fields = Object.keys(data) as (keyof Book)[];

        if (fields.length > 0) {
            const setClauses = fields.map(field => `${field} = ?`).join(', ');
            const values = fields.map(field => data[field]);
            const sql = `UPDATE books SET ${setClauses} WHERE id = ?`;
            await this.db.run(sql, [...values, id]);
        }

        // Panggil SETELAH db.run() selesai — transaction sudah closed
        if (data.hashtags) {
            await this.hashtagService.syncBookHashtags(id, data.hashtags);
        }

        return this.getBookById(id);
    }

    /**
     * Delete book by id, including its sessions (sessions has no FK to books)
     * 
     * @param id string
     * @returns Promise<void>
     */
    async deleteBookById(id: string): Promise<void> {
        // executeSet runs both deletes in a single transaction
        await this.db.executeSet([
            { statement: `DELETE FROM sessions WHERE book_id = ?`, values: [id] },
            { statement: `DELETE FROM books WHERE id = ?`, values: [id] },
        ]);
    }

}