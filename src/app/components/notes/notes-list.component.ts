import { DatePipe } from '@angular/common';
import { Component, inject, Input, OnChanges, signal } from '@angular/core';
import { RouterModule } from '@angular/router';
import { AlertController, IonicModule } from '@ionic/angular';
import { NoteWithBook } from 'src/app/models/note.model';
import { NoteService } from 'src/app/services/note.service';
import { NoteEditorComponent } from './note-editor.component';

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

  readonly notes = signal<NoteWithBook[]>([]);
  readonly loaded = signal(false);
  readonly editing = signal<{ note: NoteWithBook | null } | null>(null);
  private latest = 0;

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
