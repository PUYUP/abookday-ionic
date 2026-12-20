import { Component, inject, Input, OnChanges, signal } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import { NoteWithProgress } from 'src/app/models/note.model';
import { NoteService } from 'src/app/services/note.service';
import { NoteCardComponent } from './note-card.component';
import { NoteEditorComponent } from './note-editor.component';

/** The notes of every book, newest reading first. */
@Component({
  selector: 'app-notes-list',
  standalone: true,
  imports: [IonicModule, NoteCardComponent, NoteEditorComponent],
  template: `
    @if (loaded() && notes().length === 0) {
    <p class="tw:px-4 tw:py-2 tw:text-center tw:text-neutral-600">
      @if (search) { No notes match your search. }
      @else { Nothing here yet. Add a thought or passage when you log your reading, or to any progress on a book page. }
    </p>
    }
    @for (note of notes(); track note.id) {
    <app-note-card class="tw:block tw:m-3" [note]="note" [showProgress]="true" (edit)="editing.set($event)"
      (removed)="load()"></app-note-card>
    }
    <ion-modal [isOpen]="!!editing()" (didDismiss)="editing.set(null)">
      <ng-template>
        @if (editing(); as note) {
        <app-note-editor class="ion-page" [note]="note" (saved)="editing.set(null); load()"
          (cancelled)="editing.set(null)"></app-note-editor>
        }
      </ng-template>
    </ion-modal>
  `,
})
export class NotesListComponent implements OnChanges {

  @Input() search = '';

  private service = inject(NoteService);

  readonly notes = signal<NoteWithProgress[]>([]);
  readonly loaded = signal(false);
  readonly editing = signal<NoteWithProgress | null>(null);
  private latest = 0;

  ngOnChanges() {
    this.load();
  }

  async load() {
    const request = ++this.latest;
    const notes = await this.service.list({ search: this.search });
    if (request !== this.latest) return; // a newer search is running
    this.notes.set(notes);
    this.loaded.set(true);
  }
}
