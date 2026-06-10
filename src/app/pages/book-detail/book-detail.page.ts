import { CommonModule, DecimalPipe } from '@angular/common';
import { Component, inject, OnInit, signal, WritableSignal } from '@angular/core';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { select, Store } from '@ngrx/store';
import { combineLatest, map } from 'rxjs';
import { FloorPipe } from 'src/app/pipes/floor.pipe';
import { BookActions } from 'src/app/states/actions/book.actions';
import { selectCurrentBook, selectLoadById } from 'src/app/states/selectors/book.selectors';

@Component({
  selector: 'app-book-detail',
  templateUrl: './book-detail.page.html',
  styleUrls: ['./book-detail.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    IonicModule,
    RouterModule,
    FloorPipe,
    DecimalPipe,
  ]
})
export class BookDetailPage implements OnInit {

  showToolbarShadow: WritableSignal<boolean> = signal(false);
  route = inject(ActivatedRoute);
  store = inject(Store);

  bookId: string | null = this.route.snapshot.paramMap.get('bookId');

  cl$ = combineLatest({
    book: this.store.pipe(select(selectCurrentBook(String(this.bookId)))),
    loadById: this.store.pipe(select(selectLoadById))
  }).pipe(
    map(({ book, loadById }) => ({ book, loadById }))
  )

  constructor() { }

  ngOnInit() {
    if (this.bookId) {
      this.store.dispatch(BookActions.loadBookById({ id: Number(this.bookId) }));
    }
  }

  ionViewDidEnter() {
    this.showToolbarShadow.set(true);
  }

  ngOnDestroy() {
    this.showToolbarShadow.set(false);
  }

}
