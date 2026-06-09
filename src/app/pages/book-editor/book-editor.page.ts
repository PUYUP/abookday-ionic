
import { Component, inject, OnInit, signal, WritableSignal } from '@angular/core';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { Store } from '@ngrx/store';
import { BookActions } from 'src/app/states/actions/book.actions';
import { BookState } from 'src/app/states/reducers/book.reducer';

@Component({
  selector: 'app-book-editor',
  templateUrl: './book-editor.page.html',
  styleUrls: ['./book-editor.page.scss'],
  standalone: true,
  imports: [
    IonicModule,
    RouterModule,
    FormsModule,
    ReactiveFormsModule,
  ]
})
export class BookEditorPage implements OnInit {

  store = inject(Store<BookState>);

  showToolbarShadow: WritableSignal<boolean> = signal(false);
  form: FormGroup = new FormGroup({
    title: new FormControl<string>('', [Validators.required]),
    coverUrl: new FormControl<string>('', []),
    type: new FormControl<string>('', [Validators.required]),
    pages: new FormControl<number | null>(null, [Validators.required]),
  });

  constructor() { }

  ngOnInit() { }

  ionViewDidEnter() {
    this.showToolbarShadow.set(true);
  }

  ngOnDestroy() {
    this.showToolbarShadow.set(false);
  }

  /**
   * Submit the form
   */
  onSubmit() {
    const payload = {
      ...this.form.value,
      startDate: new Date().toISOString(),
      endDate: null,
    };
    this.store.dispatch(BookActions.addBook({ payload }));
  }

}
