import { inject, Injectable } from '@angular/core';
import { BookGPTResponse } from '../models/book.models';
import { Observable } from 'rxjs/internal/Observable';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root',
})
export class AbdGptService {

  http: HttpClient = inject(HttpClient);

  /**
   * Getting book detial from plain text
   * 
   * @params content string
   * @returns Observable<BookGPTResponse>
   */
  getGptBookInfo(content: string): Observable<BookGPTResponse> {
    return this.http.post<BookGPTResponse>(`${environment.abdGptApiUrl}`, { content });
  }

}
