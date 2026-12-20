import { Component, signal, ViewChild } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import { NotesListComponent } from 'src/app/components/notes/notes-list.component';

@Component({
  selector: 'app-journal',
  standalone: true,
  imports: [IonicModule, NotesListComponent],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-buttons class="button-menu tw:mt-3 tw:ml-3" slot="start">
          <ion-back-button defaultHref="/tabs/tab1"></ion-back-button>
        </ion-buttons>
        <ion-title class="ion-text-center tw:mt-3">Reading Journal</ion-title>
        <ion-buttons slot="end" class="tw:w-14"></ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <div class="tw:w-full tw:md:w-10/12 tw:lg:w-7/12 tw:xl:w-5/12 tw:mx-auto tw:pt-3">
        <ion-searchbar [debounce]="300" placeholder="Search notes, quotes and titles"
          (ionInput)="search.set($event.detail.value ?? '')"></ion-searchbar>
        <app-notes-list [search]="search()"></app-notes-list>
      </div>
    </ion-content>
  `,
})
export class JournalPage {
  @ViewChild(NotesListComponent) list?: NotesListComponent;
  readonly search = signal('');

  ionViewWillEnter() {
    this.list?.load();
  }
}
