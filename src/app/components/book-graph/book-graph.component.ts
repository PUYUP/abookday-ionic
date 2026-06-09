import { AsyncPipe, CommonModule, JsonPipe } from '@angular/common';
import { Component, inject, Input, OnInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { select, Store } from '@ngrx/store';
import { combineLatest, map, Observable, of } from 'rxjs';
import { Book } from 'src/app/db/models/book.model';
import { BookListFilter, BookStats } from 'src/app/models/book.models';
import { BookActions } from 'src/app/states/actions/book.actions';
import { BookState } from 'src/app/states/reducers/book.reducer';
import { selectAllBooks, selectLoadAll } from 'src/app/states/selectors/book.selectors';

@Component({
  selector: 'app-book-graph',
  templateUrl: './book-graph.component.html',
  styleUrls: ['./book-graph.component.scss'],
  standalone: true,
  imports: [
    IonicModule,
    CommonModule,
    RouterModule,
    AsyncPipe,
    JsonPipe,
  ]
})
export class BookGraphComponent implements OnInit {

  @Input() wrapperHeight: number = 144;

  store = inject(Store<BookState>);

  books: BookStats[] = [
    // {
    //   id: 1,
    //   percentage: 23,
    //   coverUrl: 'assets/covers/cover-1.avif',
    //   barColor: 'tw:bg-red-100',
    // },
    // {
    //   id: 2,
    //   percentage: 10,
    //   coverUrl: 'assets/covers/cover-2.avif',
    //   barColor: 'tw:bg-purple-100',
    // },
    {
      id: 3,
      percentage: 24,
      coverUrl: 'assets/covers/cover-3.avif',
      barColor: 'tw:bg-lime-100',
    },
    {
      id: 4,
      percentage: 99,
      coverUrl: 'assets/covers/cover-4.avif',
      barColor: 'tw:bg-blue-100',
    },
    {
      id: 5,
      percentage: 34,
      coverUrl: 'assets/covers/cover-5.avif',
      barColor: 'tw:bg-pink-100',
    }
  ];

  placeholdersLength: number = 0;
  filter: BookListFilter = {};

  cl$ = combineLatest({
    books: this.store.pipe(select(selectAllBooks)),
    loadAll: this.store.pipe(select(selectLoadAll)),
  }).pipe(
    map(({ books, loadAll }) => ({ books, loadAll }))
  )

  constructor() {

  }

  ngOnInit() {
    this.placeholdersLength = 6 - this.books.length;
    this.store.dispatch(BookActions.loadBooks({ params: this.filter }));
  }

}
