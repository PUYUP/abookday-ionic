import { AsyncPipe, DecimalPipe } from '@angular/common';
import {
  Component,
  OnDestroy,
  OnInit,
  ViewChild,
  inject,
  signal,
  computed,
  WritableSignal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterModule } from '@angular/router';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { Device } from '@capacitor/device';
import {
  IonicModule,
  IonModal,
  ModalController,
  NavController,
  ToastController,
} from '@ionic/angular';
import { Actions } from '@ngrx/effects';
import { select, Store } from '@ngrx/store';
import { subSeconds } from 'date-fns';
import { combineLatest, firstValueFrom, map } from 'rxjs';
import { Book } from 'src/app/db/models/book.model';
import { FloorPipe } from 'src/app/pipes/floor.pipe';
import { GetTextColorPipe } from 'src/app/pipes/get-text-color-pipe';
import { SpeechConfig, WebSpeechService } from 'src/app/services/web-speech.service';
import { BookActions } from 'src/app/states/actions/book.actions';
import { SessionActions } from 'src/app/states/actions/session.actions';
import { selectFindBookByTitle } from 'src/app/states/selectors/book.selectors';
import { selectGPTBookInfo } from 'src/app/states/selectors/session.selectors';
import { getInitials } from 'src/app/utils/helpers';
import { selectConfigs } from 'src/app/states/selectors/app.selectors';

@Component({
  selector: 'app-speech-entry',
  templateUrl: './speech-entry.page.html',
  styleUrls: ['./speech-entry.page.scss'],
  standalone: true,
  imports: [
    IonicModule,
    RouterModule,
    AsyncPipe,
    DecimalPipe,
    FloorPipe,
    GetTextColorPipe,
  ],
})
export class SpeechEntryPage implements OnInit, OnDestroy {
  @ViewChild('bookSimilarityModal') bookSimilarityModal!: IonModal;

  navCtrl = inject(NavController);
  modalCtrl = inject(ModalController);
  toastCtrl = inject(ToastController);
  webSpeech = inject(WebSpeechService);
  store = inject(Store);
  actions$ = inject(Actions);

  // ── Capacitor-only state ─────────────────────────────────────────────
  private isNative = Capacitor.isNativePlatform();
  private capacitorListening = signal(false);
  private capacitorPermitted = false; // permission checked once, cached
  private capacitorListenersSet = false; // listeners attached only once
  private isIgnoringNativeResults = false; // true during restart gap to drop stale buffer

  // ── Unified reactive state (reads from service on web, local on native) ─
  readonly isListening = computed(() =>
    this.isNative ? this.capacitorListening() : this.webSpeech.status() === 'listening'
  );

  readonly speechResult = computed(() =>
    this.isNative ? this._nativeResult() : this.webSpeech.displayTranscript()
  );

  readonly hasError = computed(() =>
    !this.isNative && this.webSpeech.status() === 'error'
  );

  readonly errorMessage = computed(() => this.webSpeech.errorMessage());

  /** True when there is something to confirm */
  readonly hasContent = computed(() => this.speechResult().trim().length > 0);

  /** Supported languages for the toggle */
  readonly selectedLang: WritableSignal<string> = signal('id');

  private _nativeResult: WritableSignal<string> = signal('');

  silenceTimer: ReturnType<typeof setTimeout> | null = null;
  SILENCE_TIMEOUT_MS = 5000; // 3 detik

  // preare session
  sessionPayload = {
    id: '',
    start_time: '',
    end_time: '',
    seconds_read: 0,
    from_page: 0,
    to_page: 0,
    book_id: '',
    target_seconds: 0,
  }

  getInitial = getInitials;

  // ngx listener
  cl$ = combineLatest({
    gptInfo: this.store.pipe(select(selectGPTBookInfo)),
    similarBooks: this.store.pipe(select(selectFindBookByTitle)),
    configs: this.store.pipe(select(selectConfigs)),
  }).pipe(
    map(({ gptInfo, similarBooks, configs }) => ({ gptInfo, similarBooks, configs }))
  );

  constructor() {
    this.actions$.pipe(takeUntilDestroyed()).subscribe(async (action: any) => {
      if (action.type === SessionActions.getGPTBookInfoSuccess.type) {
        // getting book info from gpt
        const title = action.result.title;
        const minutes = action.result.reading_time_minutes;
        const from_page = action.result.from_page;
        const to_page = action.result.to_page;

        if (title && minutes && from_page && to_page) {
          this.store.dispatch(BookActions.findBooksByTitle({ title }));
          this.sessionPayload = {
            ...this.sessionPayload,
            seconds_read: minutes * 60,
            from_page: from_page,
            to_page: to_page,
          }
        }
      }

      if (action.type === BookActions.findBooksByTitleSuccess.type) {
        // getting book info from gpt
        const books = action.result.results;

        if (books.length > 1) {
          this.bookSimilarityModal.present();
        } else if (books.length === 1) {
          const { configs } = await firstValueFrom(this.cl$);
          const dailyTargetSeconds = configs.result.dailyTargetSeconds || 0;
          const book = books[0];
          const bookFormat = book.format;

          // submit session
          const end_time = new Date();
          const start_time = subSeconds(end_time, this.sessionPayload.seconds_read);
          this.sessionPayload = {
            ...this.sessionPayload,
            id: crypto.randomUUID(),
            book_id: book.id,
            end_time: end_time.toISOString(),
            start_time: start_time.toISOString(),
            target_seconds: dailyTargetSeconds,
          }

          if (bookFormat == 'audiobook') {
            this.sessionPayload = {
              ...this.sessionPayload,
              from_page: book.last_read_page || 0,
              to_page: (book.last_read_page || 0) + this.sessionPayload.seconds_read,
            }
          }

          this.store.dispatch(SessionActions.addSession({ payload: this.sessionPayload }));

          setTimeout(() => {
            this.navCtrl.back();
          }, 250);
        }
      }
    });
  }

  ngOnInit() {
    this.getConfig();

    // this.store.dispatch(SessionActions.getGPTBookInfo({
    //   content: 'malam terlihat terang halaman 11 sampai 15 2 jam',
    // }));
  }

  async getConfig() {
    const language = await Preferences.get({ 'key': 'appLanguage' });
    if (language.value) {
      const languageJson = JSON.parse(language.value);
      this.selectedLang.set(languageJson.code);
    } else {
      const { value } = await Device.getLanguageTag();
      if (value) {
        this.selectedLang.set(value);
      }
    }
  }

  ionViewDidEnter() {
    this.getConfig();
    this.initializeRecognition();
  }

  ionViewWillLeave() {
    // Full teardown on page leave — removes listeners and resets flags
    if (this.isNative) {
      this.teardownCapacitor();
    } else {
      this.webSpeech.stop();
    }
  }

  // ─────────────────────────────────────────────────────────────────────
  // Initialization
  // ─────────────────────────────────────────────────────────────────────

  async initializeRecognition() {
    if (this.isNative) {
      await this.startCapacitor();
    } else {
      await this.startWeb();
    }
  }

  // ─────────────────────────────────────────────────────────────────────
  // Capacitor (native iOS / Android)
  // ─────────────────────────────────────────────────────────────────────

  /**
   * Check + request permission once, cache the result.
   * Returns true if permission is granted.
   */
  private async ensureCapacitorPermission(): Promise<boolean> {
    if (this.capacitorPermitted) return true;

    try {
      const { available } = await SpeechRecognition.available();
      if (!available) {
        await this.showToast('Speech Recognition is not available on this device.');
        this.navCtrl.back();
        return false;
      }

      const { speechRecognition } = await SpeechRecognition.checkPermissions();
      if (speechRecognition === 'granted') {
        this.capacitorPermitted = true;
        return true;
      }

      const perm = await SpeechRecognition.requestPermissions();
      if (perm.speechRecognition !== 'granted') {
        await this.showToast('Microphone permission is required for this feature.');
        return false;
      }

      this.capacitorPermitted = true;
      return true;
    } catch (error) {
      console.error('[Capacitor] permission check error:', error);
      return false;
    }
  }

  /**
   * Attach Capacitor listeners exactly once.
   * Subsequent calls are no-ops — prevents listener accumulation on restart.
   */
  private async attachCapacitorListeners() {
    const { listening } = await SpeechRecognition.isListening();
    this.capacitorListening.set(listening);

    if (this.capacitorListenersSet) return;
    this.capacitorListenersSet = true;

    SpeechRecognition.addListener('partialResults', (data: any) => {
      if (this.isIgnoringNativeResults) return; // drop stale buffer after restart
      if (data.matches?.length) {
        this._nativeResult.set(data.matches[data.matches.length - 1]);
      }

      // Ada suara masuk → reset timer
      if (this.silenceTimer) clearTimeout(this.silenceTimer);
      this.silenceTimer = setTimeout(() => {
        console.log("User diam selama 3 detik, stop...");
        SpeechRecognition.stop();
      }, this.SILENCE_TIMEOUT_MS);
    });

    SpeechRecognition.addListener('listeningState', (data: any) => {
      this.capacitorListening.set(data.status === 'started');

      if (data.status === "stopped") {
        if (this.silenceTimer) clearTimeout(this.silenceTimer);
        console.log("Selesai mendengarkan");
      }
    });
  }

  private async startCapacitor() {
    const permitted = await this.ensureCapacitorPermission();
    if (!permitted) {
      // Graceful fallback to Web Speech
      await this.startWeb();
      return;
    }

    try {
      await SpeechRecognition.start({
        language: this.selectedLang(),
        maxResults: 5,
        partialResults: true,
        popup: false,
      });

      // Timer awal — kalau dari awal user langsung diam
      this.silenceTimer = setTimeout(() => {
        console.log("Tidak ada suara sama sekali, stop...");
        this.capacitorListening.set(false);
      }, this.SILENCE_TIMEOUT_MS);

      // Attach once — safe to call on every startCapacitor()
      this.attachCapacitorListeners();
    } catch (error) {
      console.error('[Capacitor] SpeechRecognition start error:', error);
      await this.startWeb(); // fall back
    }
  }

  // ─────────────────────────────────────────────────────────────────────
  // Web / PWA (uses WebSpeechService)
  // ─────────────────────────────────────────────────────────────────────

  private async startWeb() {
    if (!WebSpeechService.isSupported()) {
      await this.showToast('Your browser does not support Speech Recognition.');
      this.navCtrl.back();
      return;
    }

    // Trigger permission prompt early for a better UX
    const granted = await this.webSpeech.requestMicPermission();
    if (!granted) {
      await this.showToast(this.webSpeech.errorMessage(), 'warning');
      return;
    }

    const config: SpeechConfig = {
      lang: this.selectedLang(),
      continuous: false,
      interimResults: true,
      autoRestart: false,
      maxRestartAttempts: 5,
      minConfidence: 0,
    };

    const started = await this.webSpeech.start(config);
    if (!started) {
      await this.showToast(this.webSpeech.errorMessage(), 'danger');
    }
  }

  // ─────────────────────────────────────────────────────────────────────
  // Controls
  // ─────────────────────────────────────────────────────────────────────

  async restart() {
    if (this.isNative) {
      this.isIgnoringNativeResults = true;  // start ignoring stale buffer
      await this.stopCapacitor();
      this._nativeResult.set('');
      await this.startCapacitor();
      this.isIgnoringNativeResults = false; // new session started, accept results
    } else {
      // reset() clears transcript first, then start fresh
      await this.webSpeech.reset();
      await this.webSpeech.start({
        lang: this.selectedLang(),
        continuous: false,
        interimResults: true,
        autoRestart: false,
        maxRestartAttempts: 5,
        minConfidence: 0,
      });
    }
  }

  async reset() {
    if (this.isNative) {
      this.isIgnoringNativeResults = true;  // block stale buffer during stop
      await this.stopCapacitor();
      this._nativeResult.set('');
      this.isIgnoringNativeResults = false;
    } else {
      await this.webSpeech.reset();
    }
  }

  back() {
    this.navCtrl.back();
  }

  async confirm() {
    if (!this.hasContent()) return;

    if (this.isNative) {
      await this.stopCapacitor();
    } else {
      this.webSpeech.pause();
    }

    this.store.dispatch(SessionActions.getGPTBookInfo({ content: this.speechResult() }));
  }

  onModalDismiss() {
    if (!this.isNative) {
      this.webSpeech.resume();
    } else {
      // startCapacitor() reuses existing listeners — safe after stopCapacitor()
      this.startCapacitor();
    }
  }

  // ─────────────────────────────────────────────────────────────────────
  // Language switching
  // ─────────────────────────────────────────────────────────────────────

  async onLangChange(lang: string) {
    this.selectedLang.set(lang);

    if (this.isNative) {
      await this.stopCapacitor(); // stop only — listeners stay attached
      this._nativeResult.set('');
      await this.startCapacitor();
    } else {
      await this.webSpeech.switchLang(lang);
    }
  }

  // ─────────────────────────────────────────────────────────────────────
  // Helpers
  // ─────────────────────────────────────────────────────────────────────

  private async stopCapacitor() {
    try {
      SpeechRecognition.stop();
    } catch (e) {
      console.warn('[Capacitor] stop error:', e);
    }

    // Wait for native engine to fully release the audio session.
    // Without this delay, calling start() immediately after stop()
    // causes the plugin to silently fail or fire no events.
    await this.delayMs(300);

    this.capacitorListening.set(false);
  }

  /**
   * Full teardown — removes listeners and resets listener flag.
   * Call this only when leaving the page, not between restarts.
   */
  private async teardownCapacitor() {
    try {
      SpeechRecognition.stop();
      SpeechRecognition.removeAllListeners();
    } catch (e) {
      console.warn('[Capacitor] teardown error:', e);
    }
    this.capacitorListening.set(false);
    this.capacitorListenersSet = false;
  }

  private async stopAll() {
    if (this.isNative) {
      await this.teardownCapacitor();
    } else {
      await this.webSpeech.stop();
    }
  }

  private delayMs(ms: number) {
    return new Promise<void>((r) => setTimeout(r, ms));
  }

  private async showToast(
    message: string,
    color: 'primary' | 'warning' | 'danger' = 'primary',
    duration = 3000
  ) {
    const toast = await this.toastCtrl.create({ message, color, duration, position: 'bottom' });
    await toast.present();
  }

  /**
   * Choose book for session creation
   */
  async chooseBook(book: Book) {
    const { configs } = await firstValueFrom(this.cl$);
    const dailyTargetSeconds = configs.result.dailyTargetSeconds || 0;

    const bookFormat = book.format;
    const end_time = new Date();
    const start_time = subSeconds(end_time, this.sessionPayload.seconds_read);
    this.sessionPayload = {
      ...this.sessionPayload,
      id: crypto.randomUUID(),
      book_id: book.id,
      end_time: end_time.toISOString(),
      start_time: start_time.toISOString(),
      target_seconds: dailyTargetSeconds
    }

    if (bookFormat == 'audiobook') {
      this.sessionPayload = {
        ...this.sessionPayload,
        from_page: book.last_read_page || 0,
        to_page: (book.last_read_page || 0) + this.sessionPayload.seconds_read,
      }
    }

    this.store.dispatch(SessionActions.addSession({ payload: this.sessionPayload }));
    this.bookSimilarityModal.dismiss();
    this.navCtrl.back();
  }

  ngOnDestroy() {
    this.stopAll();
  }
}