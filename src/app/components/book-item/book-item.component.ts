import { CommonModule, DecimalPipe } from '@angular/common';
import { Component, Input, OnInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { Book } from 'src/app/db/models/book.model';
import { FloorPipe } from 'src/app/pipes/floor.pipe';
import { GetTextColorPipe } from 'src/app/pipes/get-text-color-pipe';
import { getInitials } from 'src/app/utils/helpers';

@Component({
  selector: 'app-book-item',
  templateUrl: './book-item.component.html',
  styleUrls: ['./book-item.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    IonicModule,
    RouterModule,
    GetTextColorPipe,
    FloorPipe,
    DecimalPipe,
  ]
})
export class BookItemComponent implements OnInit {

  @Input() book!: Book;
  @Input() last!: boolean;

  getInitial = getInitials;

  constructor() { }

  ngOnInit() {
    console.log(this.book);
  }

}
