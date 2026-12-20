import { importProvidersFrom } from '@angular/core';
import { provideRouter } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { provideMockActions } from '@ngrx/effects/testing';
import { provideMockStore } from '@ngrx/store/testing';
import { EMPTY, Subject } from 'rxjs';
import { AppService } from '../services/app.service';
import { BackupService } from '../services/backup.service';
import { BookService } from '../services/book.service';
import { HashtagService } from '../services/hashtags.service';
import { StatsService } from '../services/stats.service';
import { NoteService } from '../services/note.service';
import { SessionService } from '../services/session.service';
import { SQLiteService } from '../services/sqlite.service';
import { StorageService } from '../services/storage.service';
import { SupabaseService } from '../services/supabase.service';
import { initialState as app } from '../states/reducers/app.reducer';
import { initialState as book } from '../states/reducers/book.reducer';
import { initialState as session } from '../states/reducers/session.reducer';

const counts = async () => ({ books: 0, sessions: 0, configs: 0, hashtags: 0, book_hashtags: 0 });

/** Everything a page or effect needs to start: initial store state, logged out, no database. */
export const appTestingProviders = () => [
  importProvidersFrom(IonicModule.forRoot()),
  provideRouter([]),
  provideMockActions(() => EMPTY),
  provideMockStore({ initialState: { app, book, session } }),
  {
    provide: SupabaseService,
    useValue: { getUser: async () => null, getSession: async () => null },
  },
  {
    provide: BackupService,
    useValue: { progress$: new Subject(), autoSync: async () => undefined, getUnsyncedCounts: counts, getServerCounts: counts },
  },
  { provide: StatsService, useValue: { finishEstimate: async () => null } },
  { provide: NoteService, useValue: { list: async () => [] } },
  ...[AppService, BookService, HashtagService, SessionService, SQLiteService, StorageService]
    .map(service => ({ provide: service, useValue: {} })),
];
