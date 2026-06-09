import { CommonModule } from '@angular/common';
import { Component, OnInit, signal, WritableSignal } from '@angular/core';
import { RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';

@Component({
  selector: 'app-book-editor',
  templateUrl: './book-editor.page.html',
  styleUrls: ['./book-editor.page.scss'],
  standalone: true,
  imports: [
    IonicModule,
    CommonModule,
    RouterModule,
  ]
})
export class BookEditorPage implements OnInit {

  showToolbarShadow: WritableSignal<boolean> = signal(false);

  constructor() { }

  ngOnInit() { }

  ionViewDidEnter() {
    this.showToolbarShadow.set(true);
  }

  ngOnDestroy() {
    this.showToolbarShadow.set(false);
  }

}
