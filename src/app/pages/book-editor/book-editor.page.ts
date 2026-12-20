
import { Component, inject, OnInit, signal, WritableSignal } from '@angular/core';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { AlertController, IonicModule, NavController } from '@ionic/angular';
import { Store } from '@ngrx/store';
import { BookActions } from 'src/app/states/actions/book.actions';
import { BookState } from 'src/app/states/reducers/book.reducer';
import { Camera } from '@capacitor/camera';
import { BookSearchComponent } from 'src/app/components/book-search/book-search.component';
import { BookCatalogService, FoundBook } from 'src/app/services/book-catalog.service';
import { CoverDbService } from 'src/app/services/cover-db.service';
import { ColorPickerControl, CompactPickerComponent } from '@iplab/ngx-color-picker';
import { CommonModule } from '@angular/common';
import { getTextColor } from 'src/app/utils/color-luminance';
import { Actions } from '@ngrx/effects';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { getInitials } from 'src/app/utils/helpers';
import { BOOK_FORMAT_OPTIONS } from 'src/app/models/book.models';

@Component({
  selector: 'app-book-editor',
  templateUrl: './book-editor.page.html',
  styleUrls: ['./book-editor.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    IonicModule,
    RouterModule,
    FormsModule,
    ReactiveFormsModule,
    CompactPickerComponent,
    BookSearchComponent,
  ]
})
export class BookEditorPage implements OnInit {

  store = inject(Store<BookState>);
  coverService = inject(CoverDbService);
  navCtrl = inject(NavController);
  alertCtrl = inject(AlertController);
  route = inject(ActivatedRoute);
  actions$ = inject(Actions);

  coverBlob!: Blob;
  coverPreview: WritableSignal<string> = signal('');
  textColor: WritableSignal<string> = signal('#000');

  showToolbarShadow: WritableSignal<boolean> = signal(false);
  form: FormGroup = new FormGroup({
    title: new FormControl<string>('', [Validators.required]),
    author: new FormControl<string>('', []),
    type: new FormControl<string>('fiction', [Validators.required]),
    format: new FormControl<string>('', [Validators.required]),
    pages: new FormControl<number | null>(null, [Validators.required]),
    progress_bar_color: new FormControl<string>('', []),
    hashtags: new FormControl<string>('', []),
  });

  readonly searching: WritableSignal<boolean> = signal(false);
  readonly coverLoading: WritableSignal<boolean> = signal(false);
  catalog = inject(BookCatalogService);

  getInitial = getInitials;
  public compactControl = new ColorPickerControl();
  bookId: string | null = this.route.snapshot.paramMap.get('bookId');
  bookFormats = BOOK_FORMAT_OPTIONS;
  isPrivate: boolean = false;

  constructor() {
    this.actions$.pipe(takeUntilDestroyed()).subscribe(async (action: any) => {
      if (action.type === BookActions.loadBookByIdSuccess.type) {
        this.isPrivate = action.result.private === 1;

        // fill the form
        this.form.patchValue({
          title: action.result.title,
          author: action.result.author,
          type: action.result.type,
          format: action.result.format,
          pages: action.result.format == 'audiobook' ? (action.result.pages / 60 / 60).toString().replaceAll(',', '.') : action.result.pages,
          progress_bar_color: action.result.progress_bar_color,
          hashtags: action.result.hashtags,
        });

        if (action.result.cover) {
          const cover = await this.coverService.getCover(action.result.cover);
          if (cover) {
            this.coverPreview.set(URL.createObjectURL(cover));
          }
        }
      }
    });
  }

  ngOnInit() {
    // getting the book info if bookId is present
    if (this.bookId) {
      this.store.dispatch(BookActions.loadBookById({ id: this.bookId }));
    }
  }

  ionViewDidEnter() {
    this.showToolbarShadow.set(true);
  }

  ngOnDestroy() {
    this.showToolbarShadow.set(false);
  }

  /**
   * Submit the form
   */
  async onSubmit() {
    let payload = {
      ...this.form.value,
      private: this.isPrivate ? 1 : 0,
      // audiobook hours converted to seconds
      pages: this.form.value.format == 'audiobook' ? this.form.value.pages * 60 * 60 : this.form.value.pages,
    };

    if (this.coverBlob) {
      // save cover first
      const coverId = Math.floor(Date.now() / 1000);
      await this.coverService.saveCover(String(coverId), this.coverBlob);

      payload = {
        ...payload,
        cover: coverId,
        cover_url: null, // not uploaded yet
      }
    }

    // determine progress bar color
    if (!this.form.value.progress_bar_color || this.form.value.progress_bar_color == '') {
      payload = {
        ...payload,
        progress_bar_color: '#a7e6ff'
      }
    }

    if (this.bookId) {
      // update
      this.store.dispatch(BookActions.updateBook({
        id: this.bookId,
        payload
      }))
    } else {
      // add
      payload = {
        ...payload,
        id: crypto.randomUUID(),
        start_date: new Date().toISOString(),
        end_date: null,
        status: 'pending',
        active: true,
      }

      this.store.dispatch(BookActions.addBook({ payload }));
    }

    // redirect to home
    this.navCtrl.back();
  }

  /**
   * Fill the form with a book from the catalog
   */
  async useFoundBook(book: FoundBook) {
    this.searching.set(false);
    this.form.patchValue({
      title: book.title,
      author: book.author ?? '',
      format: this.form.value.format || 'paperback',
    });
    // an audiobook is measured in hours
    if (book.pages && this.form.value.format !== 'audiobook') {
      this.form.patchValue({ pages: book.pages });
    }

    if (!book.cover_id) return;
    this.coverLoading.set(true);
    const cover = await this.catalog.downloadCover(book.cover_id);
    this.coverLoading.set(false);
    if (cover) {
      this.coverBlob = cover;
      this.coverPreview.set(URL.createObjectURL(cover));
    }
  }

  async takePicture() {
    try {
      const result = await Camera.takePhoto({
        quality: 50,
        includeMetadata: true,
      });

      this.coverBlob = await fetch(result.webPath!).then(r => r.blob());
      this.coverPreview.set(URL.createObjectURL(this.coverBlob))
    } catch (e) {
      const error = e as any;
      // error.code contains the structured error code (e.g. 'OS-PLUG-CAMR-0003')
      // when thrown by the native layer. See the Errors section for all codes.
      const message = error.code ? `[${error.code}] ${error.message}` : error.message;
      console.error('takePhoto failed:', message);
    }
  }

  /**
   * Listen color picker modal dimissed
   */
  colorPickerDimissed(event: CustomEvent) {
    const { data } = event.detail;
    if (data && data.confirm) {
      const hexColor = this.compactControl.value.toHexString();
      const textColor = getTextColor(hexColor);
      this.textColor.set(textColor);

      this.form.patchValue({
        progress_bar_color: hexColor,
      });
    }
  }

  /**
   * Delete book
   */
  async deleteBook() {
    const alert = await this.alertCtrl.create({
      header: 'Delete Confirmation',
      message: 'This action cannot be undone.',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Delete',
          role: 'destructive',
          handler: () => {
            if (this.bookId) {
              this.store.dispatch(BookActions.deleteBook({ id: this.bookId }));
              this.navCtrl.pop().then(() => this.navCtrl.pop());
            }
          }
        },
      ],
    });

    await alert.present();
  }

}
