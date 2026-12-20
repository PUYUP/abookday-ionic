import { AfterViewInit, Component, ElementRef, EventEmitter, NgZone, OnDestroy, Output, ViewChild, inject, signal } from '@angular/core';
import { IonicModule } from '@ionic/angular';

const SCAN_INTERVAL_MS = 120;

/** Book barcodes are EAN-13 numbers starting with 978 or 979. */
export function isBookBarcode(code: string): boolean {
  return /^97[89]\d{10}$/.test(code);
}

/** What the reader can do about a camera that does not start. */
export function cameraErrorMessage(error: any): string {
  switch (error?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Camera access is blocked. Allow the camera for this site in your browser settings, then try again.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'No camera was found on this device.';
    case 'NotReadableError':
    case 'AbortError':
      return 'The camera is being used by another app. Close it, then try again.';
    default:
      return 'The camera could not be started.';
  }
}

/** Reads book barcodes with the camera in the browser. The native apps use a plugin instead. */
@Component({
  selector: 'app-barcode-scanner',
  standalone: true,
  imports: [IonicModule],
  template: `
    @if (error()) {
    <div class="tw:p-6 tw:text-center">
      <p role="alert">{{ error() }}</p>
      <ion-button shape="round" (click)="start()">Try again</ion-button>
      <ion-button shape="round" fill="clear" (click)="closed.emit()">Type the ISBN instead</ion-button>
    </div>
    }
    <div [hidden]="error()">
      <div class="tw:relative tw:overflow-hidden tw:bg-black tw:aspect-[4/3]">
        <video #video playsinline muted class="tw:w-full tw:h-full tw:object-cover"></video>
        @if (ready()) {
        <div class="tw:absolute tw:inset-x-8 tw:top-1/4 tw:bottom-1/4 tw:rounded-xl tw:border-2 tw:border-white"></div>
        } @else {
        <div class="tw:absolute tw:inset-0 tw:flex tw:items-center tw:justify-center">
          <ion-spinner color="light"></ion-spinner>
        </div>
        }
      </div>
      <p class="tw:px-6 tw:text-center" aria-live="polite">{{ hint() }}</p>
      <div class="tw:flex tw:justify-center">
        <ion-button shape="round" fill="clear" (click)="closed.emit()">Cancel</ion-button>
      </div>
    </div>
  `,
})
export class BarcodeScannerComponent implements AfterViewInit, OnDestroy {

  @Output() scanned = new EventEmitter<string>();
  @Output() closed = new EventEmitter<void>();

  @ViewChild('video') private video!: ElementRef<HTMLVideoElement>;

  private zone = inject(NgZone);
  private canvas = document.createElement('canvas');
  private stream: MediaStream | null = null;
  private timer?: ReturnType<typeof setTimeout>;
  /** Grows with every start and stop, so an older start notices it is outdated */
  private run = 0;

  readonly ready = signal(false);
  readonly error = signal('');
  readonly hint = signal('Hold the barcode on the back of the book inside the frame.');

  ngAfterViewInit() {
    this.start();
  }

  ngOnDestroy() {
    this.stop();
  }

  async start() {
    this.stop();
    const run = this.run;
    this.error.set('');
    this.ready.set(false);

    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser has no camera access');
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        // only wishes: a required value would fail on cameras that don't have it
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
      if (run !== this.run) return stream.getTracks().forEach(track => track.stop());
      this.stream = stream;

      const video = this.video.nativeElement;
      video.muted = true;
      video.srcObject = stream;
      await video.play();

      const { prepareZXingModule, readBarcodes } = await import('zxing-wasm/reader');
      await prepareZXingModule({
        overrides: { locateFile: (path: string) => path.endsWith('.wasm') ? `/assets/${path}` : path },
        fireImmediately: true,
      });
      if (run !== this.run) return;
      this.ready.set(true);
      this.zone.runOutsideAngular(() => this.scan(run, readBarcodes));
    } catch (error) {
      if (run !== this.run) return;
      console.error('Barcode scanner failed to start:', error);
      this.stop();
      this.error.set(cameraErrorMessage(error));
    }
  }

  private stop() {
    this.run++;
    clearTimeout(this.timer);
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = null;
  }

  private async scan(run: number, read: typeof import('zxing-wasm/reader').readBarcodes) {
    const image = this.grabFrame();
    if (image) {
      const results = await read(image, { formats: ['EAN-13'], tryHarder: true, maxNumberOfSymbols: 4 }).catch(() => []);
      if (run !== this.run) return;
      const codes = results.filter(result => result.isValid).map(result => result.text);
      const isbn = codes.find(isBookBarcode);
      if (isbn) {
        this.zone.run(() => {
          this.stop();
          this.scanned.emit(isbn);
        });
        return;
      }
      if (codes.length > 0) {
        this.zone.run(() => this.hint.set('That is not a book barcode. Look for the one starting with 978 or 979.'));
      }
    }
    this.timer = setTimeout(() => this.scan(run, read), SCAN_INTERVAL_MS);
  }

  private grabFrame(): ImageData | null {
    const { videoWidth: width, videoHeight: height } = this.video.nativeElement;
    if (!width || !height) return null;
    // enough detail for a barcode, without keeping slower phones busy
    const scale = Math.min(1, 1280 / Math.max(width, height));
    this.canvas.width = Math.round(width * scale);
    this.canvas.height = Math.round(height * scale);
    const context = this.canvas.getContext('2d', { willReadFrequently: true })!;
    context.drawImage(this.video.nativeElement, 0, 0, this.canvas.width, this.canvas.height);
    return context.getImageData(0, 0, this.canvas.width, this.canvas.height);
  }
}
