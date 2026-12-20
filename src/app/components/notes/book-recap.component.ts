import { Component, inject, Input, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';
import { AlertController, IonicModule } from '@ionic/angular';
import { firstValueFrom, timeout } from 'rxjs';
import { NoteWithProgress } from 'src/app/models/note.model';
import { AbdGptService } from 'src/app/services/abd-gpt.service';

const AI_CONSENT_KEY = 'recapConsent';

/** Reminds the reader where they were, from their own notes. */
@Component({
  selector: 'app-book-recap',
  standalone: true,
  imports: [IonicModule],
  template: `
    @if (recap(); as data) {
    <div class="tw:rounded-2xl tw:bg-orange-50 tw:p-4" aria-live="polite">
      @switch (data.state) {
      @case ('loading') { <ion-spinner name="dots"></ion-spinner> }
      @case ('failed') { <p class="tw:m-0">The reminder isn't available right now. Your notes are below.</p> }
      @case ('done') {
      <p class="tw:m-0 tw:whitespace-pre-wrap">{{ data.text }}</p>
      <p class="tw:m-0 tw:mt-2 tw:text-xs tw:text-neutral-600">Written by AI from your notes only</p>
      }
      }
    </div>
    } @else {
    <div class="tw:flex tw:justify-center">
      <ion-button fill="outline" size="small" shape="round" (click)="whereWasI()">
        <ion-icon slot="start" name="sparkles-outline"></ion-icon>
        Where was I?
      </ion-button>
    </div>
    }
  `,
})
export class BookRecapComponent {

  @Input({ required: true }) title!: string;
  /** Newest first */
  @Input({ required: true }) notes!: NoteWithProgress[];

  private ai = inject(AbdGptService);
  private alertCtrl = inject(AlertController);

  readonly recap = signal<{ state: 'loading' | 'done' | 'failed'; text: string } | null>(null);

  async whereWasI() {
    if (!(await this.mayUseAi())) return;
    this.recap.set({ state: 'loading', text: '' });
    const notes = [...this.notes].reverse().map(({ kind, text, page, to_page, format }) =>
      ({ kind, text, page: page ?? (format === 'audiobook' ? null : to_page) }));
    try {
      const { recap } = await firstValueFrom(this.ai.getRecap(this.title, notes).pipe(timeout(20000)));
      this.recap.set({ state: 'done', text: recap });
    } catch (error) {
      console.error('Recap failed:', error);
      this.recap.set({ state: 'failed', text: '' });
    }
  }

  /** Notes are private, so ask before they leave the device for the first time. */
  private async mayUseAi(): Promise<boolean> {
    if ((await Preferences.get({ key: AI_CONSENT_KEY })).value === 'yes') return true;
    const alert = await this.alertCtrl.create({
      header: 'Use AI for this?',
      message: 'The title and your notes of this book are sent to an AI service (OpenAI) to write the reminder.',
      buttons: [{ text: 'Not now', role: 'cancel' }, { text: 'OK', role: 'confirm' }],
    });
    await alert.present();
    if ((await alert.onDidDismiss()).role !== 'confirm') return false;
    await Preferences.set({ key: AI_CONSENT_KEY, value: 'yes' });
    return true;
  }
}
