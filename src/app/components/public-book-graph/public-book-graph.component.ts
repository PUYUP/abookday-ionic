import { AsyncPipe, CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { select, Store } from '@ngrx/store';
import { Observable } from 'rxjs';
import { FloorPipe } from 'src/app/pipes/floor.pipe';
import { GetTextColorPipe } from 'src/app/pipes/get-text-color-pipe';
import { BookState } from 'src/app/states/reducers/book.reducer';
import { selectPublicGraph } from 'src/app/states/selectors/book.selectors';
import { getInitials } from 'src/app/utils/helpers';

@Component({
  selector: 'app-public-book-graph',
  templateUrl: './public-book-graph.component.html',
  styleUrls: ['./public-book-graph.component.scss'],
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
export class PublicBookGraphComponent implements OnInit {

  store = inject(Store);

  wrapperHeight: number = 344;
  getInitial = getInitials;
  placeholderLength: number = 6;

  graph$: Observable<BookState['publicGraph']>;

  constructor() {
    this.graph$ = this.store.pipe(select(selectPublicGraph));
  }

  ngOnInit() { }

}
