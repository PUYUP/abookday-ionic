import {
  Component,
  ElementRef,
  HostListener,
  ViewChild,
} from '@angular/core';

@Component({
  selector: 'app-tab1',
  templateUrl: 'tab1.page.html',
  styleUrls: ['tab1.page.scss'],
  standalone: false,
})
export class Tab1Page {

  graphWrapperHeight = 0;

  @ViewChild('graphWrapper')
  graphWrapper!: ElementRef<HTMLElement>;

  constructor() { }

  ionViewDidEnter() {
    this.updateGraphWrapperHeight();
  }

  @HostListener('window:resize')
  onResize() {
    this.updateGraphWrapperHeight();
  }

  private updateGraphWrapperHeight() {
    if (!this.graphWrapper) return;

    this.graphWrapperHeight =
      this.graphWrapper.nativeElement.offsetHeight;
  }
}