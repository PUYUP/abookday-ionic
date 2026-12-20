import { DatePipe } from '@angular/common';
import { Component, EventEmitter, inject, Input, Output } from '@angular/core';
import { RouterModule } from '@angular/router';
import { AlertController, IonicModule } from '@ionic/angular';
import { NoteWithProgress } from 'src/app/models/note.model';
import { NoteService } from 'src/app/services/note.service';

/** One note or quote. */
@Component({
  selector: 'app-note-card',
  standalone: true,
  imports: [IonicModule, RouterModule, DatePipe],
  template: `
    <article class="tw:p-4 tw:rounded-2xl tw:bg-neutral-50">
      <p class="tw:m-0 tw:whitespace-pre-wrap tw:break-words" [class.tw:italic]="note.kind === 'quote'">{{
        note.kind === 'quote' ? '“' + note.text + '”' : note.text }}</p>
      <div class="tw:flex tw:items-center tw:justify-between tw:mt-1">
        <span class="tw:text-xs tw:text-neutral-600">
          @if (showProgress) {
          <a [routerLink]="['/archive', note.book_id]" class="tw:font-semibold">{{ note.book_title }}</a> ·
          {{ note.start_time | date: 'd MMM yyyy' }}
          @if (pages) { · {{ pages }} }
          } @else if (note.page) { Page {{ note.page }} }
        </span>
        <span class="tw:flex tw:flex-none">
          <ion-button fill="clear" size="small" color="medium" aria-label="Edit" (click)="edit.emit(note)">
            <ion-icon slot="icon-only" name="pencil-outline"></ion-icon>
          </ion-button>
          <ion-button fill="clear" size="small" color="medium" aria-label="Delete" (click)="remove()">
            <ion-icon slot="icon-only" name="trash-outline"></ion-icon>
          </ion-button>
        </span>
      </div>
    </article>
  `,
})
export class NoteCardComponent {

  @Input({ required: true }) note!: NoteWithProgress;
  /** Book, date and pages, for places where the progress itself isn't shown */
  @Input() showProgress = false;
  @Output() edit = new EventEmitter<NoteWithProgress>();
  @Output() removed = new EventEmitter<void>();

  private notes = inject(NoteService);
  private alertCtrl = inject(AlertController);

  get pages(): string {
    const { page, from_page, to_page, format } = this.note;
    if (page) return `Page ${page}`;
    if (format === 'audiobook' || !to_page) return '';
    return from_page === to_page ? `Page ${to_page}` : `Pages ${from_page}–${to_page}`;
  }

  async remove() {
    const alert = await this.alertCtrl.create({
      header: `Delete this ${this.note.kind}?`,
      message: 'This action cannot be undone.',
      buttons: [{ text: 'Cancel', role: 'cancel' }, { text: 'Delete', role: 'destructive' }],
    });
    await alert.present();
    if ((await alert.onDidDismiss()).role !== 'destructive') return;
    await this.notes.delete(this.note.id);
    this.removed.emit();
  }
}
