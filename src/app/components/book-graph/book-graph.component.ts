import { AsyncPipe, CommonModule } from '@angular/common';
import { Component, inject, Input, OnInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { select, Store } from '@ngrx/store';
import { combineLatest, map } from 'rxjs';
import { BookListFilter } from 'src/app/models/book.models';
import { FloorPipe } from 'src/app/pipes/floor.pipe';
import { GetTextColorPipe } from 'src/app/pipes/get-text-color-pipe';
import { BookActions } from 'src/app/states/actions/book.actions';
import { BookState } from 'src/app/states/reducers/book.reducer';
import { selectBooksGraph } from 'src/app/states/selectors/book.selectors';
import { getInitials } from 'src/app/utils/helpers';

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
    GetTextColorPipe,
    FloorPipe,
  ]
})
export class BookGraphComponent implements OnInit {

  @Input() wrapperHeight: number = 144;

  store = inject(Store<BookState>);
  getInitial = getInitials;

  placeholdersLength: number = 0;
  filter: BookListFilter = {
    limit: 6,
    offset: 0,
  };

  cl$ = combineLatest({
    graph: this.store.pipe(select(selectBooksGraph)),
  }).pipe(
    map(({ graph }) => ({ graph }))
  )

  constructor() {

  }

  ngOnInit() {
    this.store.dispatch(BookActions.loadBooksGraph({ params: this.filter }));
  }

}
