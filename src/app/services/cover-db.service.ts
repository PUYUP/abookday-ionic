import { Injectable } from '@angular/core';
import { openDB, DBSchema } from 'idb';

interface CoverDB extends DBSchema {
    covers: {
        key: string;
        value: Blob;
    };
}

@Injectable({
    providedIn: 'root',
})
export class CoverDbService {

    private dbPromise = openDB<CoverDB>('abookday', 1, {
        upgrade(db) {
            if (!db.objectStoreNames.contains('covers')) {
                db.createObjectStore('covers');
            }
        },
    });

    async saveCover(id: string, blob: Blob) {
        const db = await this.dbPromise;
        return db.put('covers', blob, id);
    }

    async getCover(id: string) {
        const db = await this.dbPromise;
        return db.get('covers', id);
    }

    async deleteCover(id: string) {
        const db = await this.dbPromise;
        return db.delete('covers', id);
    }
}