import { AsyncPipe, CommonModule, DecimalPipe } from '@angular/common';
import { Component, inject, OnInit, signal, WritableSignal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { AlertButton, AlertInput, IonicModule } from '@ionic/angular';
import { Actions } from '@ngrx/effects';
import { select, Store } from '@ngrx/store';
import { Observable } from 'rxjs';
import { BookListFilter } from 'src/app/models/book.models';
import { FloorPipe } from 'src/app/pipes/floor.pipe';
import { GetTextColorPipe } from 'src/app/pipes/get-text-color-pipe';
import { BookActions } from 'src/app/states/actions/book.actions';
import { BookState } from 'src/app/states/reducers/book.reducer';
import { selectBooksByHashtags } from 'src/app/states/selectors/book.selectors';
import { getInitials } from 'src/app/utils/helpers';

@Component({
  selector: 'app-hashtag-detail',
  templateUrl: './hashtag-detail.page.html',
  styleUrls: ['./hashtag-detail.page.scss'],
  standalone: true,
  imports: [
    IonicModule,
    CommonModule,
    RouterModule,
    AsyncPipe,
    GetTextColorPipe,
    DecimalPipe,
    FloorPipe,
  ]
})
export class HashtagDetailPage implements OnInit {

  private route = inject(ActivatedRoute);
  private store = inject(Store);
  private actions$ = inject(Actions);

  slug: string | null = this.route.snapshot.paramMap.get('slug');
  name: string | null = this.route.snapshot.queryParamMap.get('name');
  hashtagId: string | null = this.route.snapshot.queryParamMap.get('id');

  showToolbarShadow: WritableSignal<boolean> = signal(false);
  books$: Observable<BookState['booksByHashtags'] | null>;

  getInitial = getInitials;

  filter: BookListFilter = {
    limit: 50,
    offset: 0,
    hashtags: [this.slug!],
  }

  inputs: AlertInput[] = [
    {
      label: 'Name',
      placeholder: 'Name of the tag',
      name: 'name',
      type: 'text',
      value: this.name,
    }
  ]

  buttons: AlertButton[] = [
    {
      text: 'Cancel',
      role: 'cancel',
      handler: () => {
        console.log('Cancel clicked');
      }
    },
    {
      text: 'Save',
      handler: (data) => {
        if (!data.name || data.name === this.name || !this.hashtagId || this.hashtagId === '') return;
        this.store.dispatch(BookActions.updateHashtagById({ id: this.hashtagId!, name: data.name }));
      }
    }
  ]

  constructor() {
    this.books$ = this.store.pipe(select(selectBooksByHashtags));
    this.actions$.pipe(takeUntilDestroyed()).subscribe(action => {
      if (action.type === BookActions.updateHashtagByIdSuccess.type) {
        this.name = action.result.name;
        this.slug = action.result.slug;
      }
    })
  }

  ngOnInit() {
    this.store.dispatch(BookActions.loadBooksByHashtags({ params: this.filter }));
  }

  ionViewDidEnter() {
    this.showToolbarShadow.set(true);
  }

  ngOnDestroy() {
    this.showToolbarShadow.set(false);
  }

}
