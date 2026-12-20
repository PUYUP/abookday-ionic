import { AfterViewInit, Component, ElementRef, EventEmitter, inject, Input, Output, signal, ViewChild } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { IonicModule } from '@ionic/angular';
import { format } from 'date-fns';
import { SessionService } from 'src/app/services/session.service';
import { drawMonthCard, toCardData } from './month-card.drawing';

/** Preview of a month as a picture to share or keep. */
@Component({
  selector: 'app-month-card',
  standalone: true,
  imports: [IonicModule],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-title class="tw:!font-extrabold">Your month</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="closed.emit()" aria-label="Close">
            <ion-icon name="close-outline" slot="icon-only"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      @if (state() === 'loading') {
      <div class="tw:flex tw:justify-center tw:p-10"><ion-spinner></ion-spinner></div>
      } @else if (state() === 'empty') {
      <p class="tw:text-center tw:pt-8">Nothing to show for this month yet.</p>
      } @else if (state() === 'failed') {
      <p class="tw:text-center tw:pt-8" role="alert">The picture could not be made. Please try again.</p>
      }
      <canvas #canvas [hidden]="state() !== 'ready'" role="img" [attr.aria-label]="description"
        class="tw:block tw:mx-auto tw:max-w-full tw:max-h-[68vh] tw:rounded-2xl tw:shadow-lg"></canvas>
      @if (state() === 'ready' && hiddenBooks()) {
      <p class="tw:text-center tw:text-sm tw:text-neutral-600">Your private books are left out.</p>
      }
    </ion-content>
    <ion-footer class="ion-no-border ion-padding">
      @if (message()) {
      <p class="tw:text-center tw:m-0 tw:mb-2" role="alert">{{ message() }}</p>
      }
      <ion-button expand="block" shape="round" [disabled]="!file" (click)="share()">
        {{ canShare ? 'Share' : 'Save picture' }}
      </ion-button>
    </ion-footer>
  `,
})
export class MonthCardComponent implements AfterViewInit {

  @Input() month = new Date();
  @Output() closed = new EventEmitter<void>();
  @ViewChild('canvas') private canvas!: ElementRef<HTMLCanvasElement>;

  private sessions = inject(SessionService);

  readonly state = signal<'loading' | 'empty' | 'failed' | 'ready'>('loading');
  readonly hiddenBooks = signal(false);
  readonly message = signal('');
  /** Made in advance: browsers only open the share sheet directly after a tap */
  file: File | null = null;
  canShare = Capacitor.isNativePlatform();
  description = '';

  async ngAfterViewInit() {
    try {
      const { results } = await this.sessions.loadSessions({
        year: this.month.getFullYear(), month: this.month.getMonth() + 1, limit: 2000,
      });
      const data = toCardData(results, this.month);
      this.hiddenBooks.set(results.some(session => Number(session.book?.private) === 1));
      if (data.days.size === 0) {
        this.state.set('empty');
        return;
      }
      await drawMonthCard(this.canvas.nativeElement, data);
      const blob = await new Promise<Blob | null>(resolve => this.canvas.nativeElement.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('No image');

      const name = format(this.month, 'MMMM yyyy');
      this.description = `Calendar of ${name} with the covers of ${data.books} books`;
      this.file = new File([blob], `a-book-day-${format(this.month, 'yyyy-MM')}.png`, { type: 'image/png' });
      this.canShare ||= !!navigator.canShare?.({ files: [this.file] });
      this.state.set('ready');
    } catch (error) {
      console.error('Month card failed:', error);
      this.state.set('failed');
    }
  }

  async share() {
    if (!this.file) return;
    this.message.set('');
    try {
      if (Capacitor.isNativePlatform()) await this.shareNative(this.file);
      else if (this.canShare) await navigator.share({ files: [this.file] });
      else this.save(this.file);
    } catch (error: any) {
      // closing the share sheet is reported as an error
      if (error?.name === 'AbortError' || /cancel/i.test(error?.message ?? '')) return;
      console.error('Sharing the month card failed:', error);
      this.message.set('Sharing did not work. Please try again.');
    }
  }

  private save(file: File) {
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  private async shareNative(file: File) {
    const { Directory, Filesystem } = await import('@capacitor/filesystem');
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve((reader.result as string).split(',')[1]);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    const { uri } = await Filesystem.writeFile({ path: file.name, data, directory: Directory.Cache });
    await Share.share({ files: [uri] });
  }
}
