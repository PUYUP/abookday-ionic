import { AsyncPipe, CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { Store } from '@ngrx/store';
import { BookActions } from 'src/app/states/actions/book.actions';
import { selectHashtags } from 'src/app/states/selectors/book.selectors';

@Component({
  selector: 'app-hashtags-list',
  templateUrl: './hashtags-list.component.html',
  styleUrls: ['./hashtags-list.component.scss'],
  standalone: true,
  imports: [
    IonicModule,
    CommonModule,
    RouterModule,
    AsyncPipe,
  ]
})
export class HashtagsListComponent implements OnInit {

  store = inject(Store);

  hashtags$ = this.store.select(selectHashtags);

  constructor() { }

  ngOnInit() {
    this.store.dispatch(BookActions.loadHashtags({
      filter: {
        limit: 100,
        offset: 0,
        orderBy: 'book_count',
        orderDir: 'DESC'
      }
    }));
  }
}
