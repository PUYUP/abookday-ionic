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

    // One object URL per cover for the app's lifetime, shared by every view
    private urls = new Map<string, Promise<string | null>>();

    async saveCover(id: string, blob: Blob) {
        await this.putCover(id, blob);
        // The old URL is not revoked: views still on screen may be using it
        this.urls.delete(String(id));
    }

    async getCover(id: string) {
        const db = await this.dbPromise;
        return db.get('covers', id);
    }

    async deleteCover(id: string) {
        const db = await this.dbPromise;
        await db.delete('covers', id);
        this.urls.delete(String(id));
    }

    async getCoverWithFallback(id: string, fallbackUrl?: string | null): Promise<string | null> {
        const key = String(id);
        let url = this.urls.get(key);
        if (!url) {
            url = this.createCoverUrl(id, fallbackUrl);
            this.urls.set(key, url);
        }

        // Without a local blob (missing or offline), try again next time
        const result = await url;
        if (!result?.startsWith('blob:') && this.urls.get(key) === url) {
            this.urls.delete(key);
        }
        return result ?? fallbackUrl ?? null;
    }

    private async putCover(id: string, blob: Blob) {
        const db = await this.dbPromise;
        return db.put('covers', blob, id);
    }

    private async createCoverUrl(id: string, fallbackUrl?: string | null): Promise<string | null> {
        const blob = await this.getCover(id);
        if (blob) return URL.createObjectURL(blob);
        if (!fallbackUrl) return null;
        try {
            const response = await fetch(fallbackUrl);
            if (!response.ok) return fallbackUrl;
            const downloaded = await response.blob();
            await this.putCover(id, downloaded);
            return URL.createObjectURL(downloaded);
        } catch {
            return fallbackUrl; // offline fallback
        }
    }

}
