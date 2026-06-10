
import { Component, inject, OnInit, signal, WritableSignal } from '@angular/core';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { IonicModule, NavController } from '@ionic/angular';
import { Store } from '@ngrx/store';
import { BookActions } from 'src/app/states/actions/book.actions';
import { BookState } from 'src/app/states/reducers/book.reducer';
import { Camera } from '@capacitor/camera';
import { CoverDbService } from 'src/app/services/cover-db.service';
import { ColorPickerControl, CompactPickerComponent } from '@iplab/ngx-color-picker';
import { CommonModule } from '@angular/common';
import { getTextColor } from 'src/app/utils/color-luminance';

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
  ]
})
export class BookEditorPage implements OnInit {

  store = inject(Store<BookState>);
  coverService = inject(CoverDbService);
  navCtrl = inject(NavController);

  coverBlob!: Blob;
  coverPreview: WritableSignal<string> = signal('');
  textColor: WritableSignal<string> = signal('#000');

  showToolbarShadow: WritableSignal<boolean> = signal(false);
  form: FormGroup = new FormGroup({
    title: new FormControl<string>('', [Validators.required]),
    coverUrl: new FormControl<string>('', []),
    type: new FormControl<string>('', [Validators.required]),
    pages: new FormControl<number | null>(null, [Validators.required]),
    progressBarColor: new FormControl<string>('', []),
  });

  public compactControl = new ColorPickerControl();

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
  async onSubmit() {
    // save cover first
    const coverId = crypto.randomUUID();
    await this.coverService.saveCover(coverId, this.coverBlob);

    const payload = {
      ...this.form.value,
      startDate: new Date().toISOString(),
      endDate: null,
      cover: coverId,
      status: 'pending',
    };
    this.store.dispatch(BookActions.addBook({ payload }));

    // redirect to home
    this.navCtrl.back();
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
        progressBarColor: hexColor,
      });
    }
  }

}
