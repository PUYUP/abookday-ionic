import { Component, computed, EventEmitter, inject, Input, OnDestroy, OnInit, Output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Capacitor } from '@capacitor/core';
import { Device } from '@capacitor/device';
import { Preferences } from '@capacitor/preferences';
import { IonicModule } from '@ionic/angular';
import { Note, NoteKind } from 'src/app/models/note.model';
import { NoteService } from 'src/app/services/note.service';
import { WebSpeechService } from 'src/app/services/web-speech.service';

/** Write or dictate a note or quote. */
@Component({
  selector: 'app-note-editor',
  templateUrl: './note-editor.component.html',
  standalone: true,
  imports: [IonicModule, FormsModule],
})
export class NoteEditorComponent implements OnInit, OnDestroy {

  /** For a new note */
  @Input() sessionId = '';
  @Input() note: Note | null = null;
  @Output() saved = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();

  private notes = inject(NoteService);
  speech = inject(WebSpeechService);

  kind: NoteKind = 'note';
  text = '';
  page: number | null = null;

  readonly saving = signal(false);
  readonly failed = signal(false);
  /** In the native apps the keyboard has its own dictation */
  readonly canDictate = !Capacitor.isNativePlatform() && WebSpeechService.isSupported();
  readonly dictating = signal(false);
  readonly hearing = computed(() => this.dictating() ? this.speech.displayTranscript() : '');

  ngOnInit() {
    if (!this.note) return;
    this.kind = this.note.kind;
    this.text = this.note.text;
    this.page = this.note.page;
  }

  ngOnDestroy() {
    if (this.dictating()) this.speech.stop();
  }

  async toggleDictation() {
    if (this.dictating()) return this.finishDictation();

    const language = await Preferences.get({ key: 'appLanguage' });
    const lang = language.value ? JSON.parse(language.value).code : (await Device.getLanguageTag()).value;
    await this.speech.reset();
    this.dictating.set(true);
    if (!(await this.speech.requestMicPermission()) || !(await this.speech.start({ lang, continuous: true }))) {
      this.dictating.set(false);
      this.failed.set(true);
    }
  }

  private async finishDictation() {
    // read before stopping: stopping clears the words not yet confirmed
    const spoken = this.speech.displayTranscript().trim();
    this.dictating.set(false);
    await this.speech.stop();
    if (spoken) this.text = [this.text.trim(), spoken].filter(Boolean).join(' ');
  }

  async save() {
    if (this.dictating()) await this.finishDictation();
    if (!this.text.trim() || this.saving()) return;

    this.saving.set(true);
    this.failed.set(false);
    const data = { kind: this.kind, text: this.text, page: Number(this.page) > 0 ? Number(this.page) : null };
    try {
      if (this.note) await this.notes.update(this.note.id, data);
      else await this.notes.add({ ...data, session_id: this.sessionId });
      this.saved.emit();
    } catch (error) {
      console.error('Saving the note failed:', error);
      this.failed.set(true);
    } finally {
      this.saving.set(false);
    }
  }
}
