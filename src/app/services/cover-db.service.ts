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

    private dbPromise = openDB<CoverDB>('abookday_db', 1, {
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

    async getCoverWithFallback(id: string, fallbackUrl?: string | null): Promise<string | null> {
        const blob = await this.getCover(id);
        if (blob) return URL.createObjectURL(blob);
        if (!fallbackUrl) return null;
        try {
            const downloaded = await fetch(fallbackUrl).then(r => r.blob());
            await this.saveCover(id, downloaded);
            return URL.createObjectURL(downloaded);
        } catch {
            return fallbackUrl; // offline fallback
        }
    }

}