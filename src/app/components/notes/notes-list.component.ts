import { DatePipe } from '@angular/common';
import { Component, inject, Input, OnChanges, signal } from '@angular/core';
import { RouterModule } from '@angular/router';
import { Preferences } from '@capacitor/preferences';
import { AlertController, IonicModule } from '@ionic/angular';
import { firstValueFrom, timeout } from 'rxjs';
import { AbdGptService } from 'src/app/services/abd-gpt.service';
import { NoteWithBook } from 'src/app/models/note.model';
import { NoteService } from 'src/app/services/note.service';
import { NoteEditorComponent } from './note-editor.component';

const AI_CONSENT_KEY = 'recapConsent';

/** Notes of one book, or of every book when no bookId is given. */
@Component({
  selector: 'app-notes-list',
  templateUrl: './notes-list.component.html',
  standalone: true,
  imports: [IonicModule, RouterModule, DatePipe, NoteEditorComponent],
})
export class NotesListComponent implements OnChanges {

  @Input() bookId: string | null = null;
  @Input() search = '';

  private service = inject(NoteService);
  private alertCtrl = inject(AlertController);
  private ai = inject(AbdGptService);

  readonly notes = signal<NoteWithBook[]>([]);
  readonly loaded = signal(false);
  readonly editing = signal<{ note: NoteWithBook | null } | null>(null);
  private latest = 0;

  readonly recap = signal<{ state: 'loading' | 'done' | 'failed'; text: string } | null>(null);

  ngOnChanges() {
    this.load();
  }

  async load() {
    const request = ++this.latest;
    const notes = await this.service.list({ book_id: this.bookId, search: this.search });
    if (request !== this.latest) return; // a newer search is running
    this.notes.set(notes);
    this.loaded.set(true);
  }

  /** Remind the reader where they were, from their own notes. */
  async whereWasI() {
    if (this.recap()?.state === 'loading' || !(await this.mayUseAi())) return;
    const notes = this.notes();
    this.recap.set({ state: 'loading', text: '' });
    try {
      const { recap } = await firstValueFrom(
        this.ai.getRecap(notes[0].book_title, [...notes].reverse().map(({ kind, text, page }) => ({ kind, text, page }))).pipe(timeout(20000))
      );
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

  onSaved() {
    this.editing.set(null);
    this.load();
  }

  async remove(note: NoteWithBook) {
    const alert = await this.alertCtrl.create({
      header: 'Delete this ' + note.kind + '?',
      message: 'This action cannot be undone.',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        { text: 'Delete', role: 'destructive' },
      ],
    });
    await alert.present();
    if ((await alert.onDidDismiss()).role !== 'destructive') return;
    await this.service.delete(note.id);
    await this.load();
  }
}
