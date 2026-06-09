import { SQLiteDBConnection } from '@capacitor-community/sqlite';
import { Injectable } from '@angular/core';
import { Book } from '../db/models/book.model';
import { BehaviorSubject, Observable } from 'rxjs';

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

    private async loadBooks(): Promise<void> {
        const books = (await this.db.query('SELECT * FROM books;')).values as Book[];
        this.bookList.next(books);
    }

    async addBook(title: string): Promise<void> {
        const sql = `INSERT INTO books (title) VALUES (?);`;
        await this.db.run(sql, [title]);
        await this.getBooks();
    }

    async updateBookById(id: string, active: number): Promise<void> {
        const sql = `UPDATE books SET active = ? WHERE id = ?`;
        await this.db.run(sql, [active, id]);
        await this.getBooks();
    }

    async deleteBookById(id: string): Promise<void> {
        const sql = `DELETE FROM books WHERE id = ?`;
        await this.db.run(sql, [id]);
        await this.getBooks();
    }
}