import { Component, EventEmitter, inject, Input, OnDestroy, OnInit, Output, signal } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import { catchError, map, of, startWith, Subject, Subscription, switchMap } from 'rxjs';
import { BookCatalogService, FoundBook } from 'src/app/services/book-catalog.service';

type State = 'idle' | 'loading' | 'done' | 'busy' | 'failed';

/** Find a book by title, author, ISBN or barcode. */
@Component({
  selector: 'app-book-search',
  templateUrl: './book-search.component.html',
  standalone: true,
  imports: [IonicModule],
})
export class BookSearchComponent implements OnInit, OnDestroy {

  @Input() query = '';
  @Output() selected = new EventEmitter<FoundBook>();
  @Output() cancelled = new EventEmitter<void>();

  catalog = inject(BookCatalogService);

  readonly state = signal<State>('idle');
  readonly books = signal<FoundBook[]>([]);
  readonly message = signal('');

  private searches = new Subject<string>();
  private subscription?: Subscription;

  ngOnInit() {
    // switchMap: an older, slower answer never replaces a newer one
    this.subscription = this.searches.pipe(
      switchMap(query => query.length < 2
        ? of({ state: 'idle' as State, books: [] as FoundBook[] })
        : this.catalog.search(query).pipe(
          map(books => ({ state: 'done' as State, books })),
          catchError(error => of({ state: (error?.status === 429 ? 'busy' : 'failed') as State, books: [] })),
          startWith({ state: 'loading' as State, books: [] }),
        )),
    ).subscribe(({ state, books }) => {
      this.state.set(state);
      this.books.set(books);
    });

    if (this.query) this.search(this.query);
  }

  ngOnDestroy() {
    this.subscription?.unsubscribe();
  }

  search(query: string | null | undefined) {
    this.query = (query ?? '').trim();
    this.message.set('');
    this.searches.next(this.query);
  }

  async scan() {
    this.message.set('');
    try {
      const code = await this.catalog.scanBarcode();
      if (!code) return;
      // other products carry the same kind of barcode
      if (!/^97[89]\d{10}$/.test(code)) {
        this.message.set('That is not a book barcode. Look for the one starting with 978 or 979.');
        return;
      }
      this.search(code);
    } catch (error) {
      console.error('Barcode scan failed:', error);
      this.message.set('The camera could not be used. You can type the ISBN instead.');
    }
  }
}
