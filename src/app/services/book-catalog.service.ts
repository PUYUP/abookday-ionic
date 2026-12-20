import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, map, Observable, timeout } from 'rxjs';
import { environment } from 'src/environments/environment';
import { CoverDbService } from './cover-db.service';

export interface FoundBook {
  title: string;
  author: string | null;
  year: number | null;
  pages: number | null;
  cover_id: number | null;
}

const COVERS = 'https://covers.openlibrary.org/b/id';

/** Books from Open Library, through our own cached endpoint. */
@Injectable({ providedIn: 'root' })
export class BookCatalogService {

  private http = inject(HttpClient);
  private coverDb = inject(CoverDbService);

  /** Title, author or ISBN */
  search(query: string): Observable<FoundBook[]> {
    return this.http
      .get<{ books: FoundBook[] }>(`${environment.abdGptApiUrl}/books`, { params: { q: query } })
      .pipe(timeout(20000), map(result => result.books));
  }

  thumbnail(coverId: number): string {
    return `${COVERS}/${coverId}-M.jpg`;
  }

  /** null when the cover can't be downloaded; a book works fine without one */
  async downloadCover(coverId: number): Promise<Blob | null> {
    try {
      const response = await fetch(`${COVERS}/${coverId}-L.jpg?default=false`, { signal: AbortSignal.timeout(15000) });
      const blob = await response.blob();
      return response.ok && blob.type.startsWith('image/') ? blob : null;
    } catch (error) {
      console.warn('Cover download failed:', error);
      return null;
    }
  }

  /** Download a cover into local storage and return its key. */
  async saveCover(coverId: number): Promise<string | null> {
    const blob = await this.downloadCover(coverId);
    if (!blob) return null;
    const key = crypto.randomUUID();
    await this.coverDb.saveCover(key, blob);
    return key;
  }

  /** Native apps only. The scanned code, or null when the reader closed the scanner. */
  async scanBarcode(): Promise<string | null> {
    const { CapacitorBarcodeScanner, CapacitorBarcodeScannerCameraDirection, CapacitorBarcodeScannerTypeHint } = await import('@capacitor/barcode-scanner');
    try {
      const { ScanResult } = await CapacitorBarcodeScanner.scanBarcode({
        hint: CapacitorBarcodeScannerTypeHint.EAN_13,
        scanInstructions: 'Point the camera at the barcode on the back of the book',
        cameraDirection: CapacitorBarcodeScannerCameraDirection.BACK,
      });
      return ScanResult || null;
    } catch (error: any) {
      // closing the scanner is reported as an error
      if (/cancel/i.test(error?.message ?? '')) return null;
      throw error;
    }
  }
}
