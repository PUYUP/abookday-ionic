import {
  Component,
  OnDestroy,
  OnInit,
  inject,
  signal,
  computed,
  WritableSignal,
} from '@angular/core';
import { RouterModule } from '@angular/router';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { Device } from '@capacitor/device';
import {
  IonicModule,
  NavController,
  ToastController,
} from '@ionic/angular';
import { Store } from '@ngrx/store';
import { firstValueFrom, timeout } from 'rxjs';
import { Book } from 'src/app/db/models/book.model';
import { SessionReviewComponent } from 'src/app/components/session-review/session-review.component';
import { BookGPTResponse } from 'src/app/models/book.models';
import { AbdGptService } from 'src/app/services/abd-gpt.service';
import { BookService } from 'src/app/services/book.service';
import { AppActions } from 'src/app/states/actions/app.actions';
import { SpeechConfig, WebSpeechService } from 'src/app/services/web-speech.service';

@Component({
  selector: 'app-speech-entry',
  templateUrl: './speech-entry.page.html',
  styleUrls: ['./speech-entry.page.scss'],
  standalone: true,
  imports: [
    IonicModule,
    RouterModule,
    SessionReviewComponent,
  ],
})
export class SpeechEntryPage implements OnInit, OnDestroy {
  navCtrl = inject(NavController);
  toastCtrl = inject(ToastController);
  webSpeech = inject(WebSpeechService);
  store = inject(Store);
  bookService = inject(BookService);
  gptService = inject(AbdGptService);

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

  /** Typing works everywhere, also where the browser has no speech recognition */
  readonly typing = signal(false);
  readonly typed = signal('');

  readonly speechResult = computed(() =>
    this.typing() ? this.typed() : this.isNative ? this._nativeResult() : this.webSpeech.displayTranscript()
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

  // what was understood, shown for review before saving; null while speaking
  readonly review = signal<{
    info: BookGPTResponse | null;
    transcript: string;
    books: Book[];
    similarCount: number;
  } | null>(null);
  readonly processing = signal(false);

  ngOnInit() {
    this.getConfig();
    this.store.dispatch(AppActions.loadConfigs());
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
        SpeechRecognition.stop();
      }, this.SILENCE_TIMEOUT_MS);
    });

    SpeechRecognition.addListener('listeningState', (data: any) => {
      this.capacitorListening.set(data.status === 'started');

      if (data.status === "stopped") {
        if (this.silenceTimer) clearTimeout(this.silenceTimer);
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
      this.startTyping();
      return;
    }

    // Trigger permission prompt early for a better UX
    const granted = await this.webSpeech.requestMicPermission();
    if (!granted) {
      this.startTyping();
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

  readonly canSpeak = this.isNative || WebSpeechService.isSupported();

  startTyping() {
    this.typed.set(this.speechResult());
    this.typing.set(true);
    if (this.isNative) this.stopCapacitor();
    else this.webSpeech.stop();
  }

  async restart() {
    this.typing.set(false);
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
    this.typed.set('');
    if (this.typing()) return;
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
    if (!this.hasContent() || this.processing()) return;
    this.processing.set(true);

    if (this.isNative) {
      await this.stopCapacitor();
    } else {
      this.webSpeech.pause();
    }

    const transcript = this.speechResult();
    try {
      const info = await this.understand(transcript);
      const [similar, others] = await Promise.all([
        info?.title ? this.bookService.findBooksByTitle(info.title) : null,
        this.bookService.loadBooks({ limit: 200 }),
      ]);
      const found = similar?.results ?? [];
      const ids = new Set(found.map(book => book.id));
      const books = [...found, ...others.results.filter(book => !ids.has(book.id))];
      this.review.set({ info, transcript, books, similarCount: found.length });
    } catch (error) {
      console.error('[SpeechEntry] could not prepare the review:', error);
      await this.showToast('Something went wrong. Please try again.', 'danger');
    } finally {
      this.processing.set(false);
    }
  }

  /** null when the AI can't be reached, so the reader can still fill in the session */
  private async understand(transcript: string): Promise<BookGPTResponse | null> {
    try {
      return await firstValueFrom(this.gptService.getGptBookInfo(transcript).pipe(timeout(20000)));
    } catch (error) {
      console.error('[SpeechEntry] AI request failed:', error);
      return null;
    }
  }

  async onSaved() {
    this.review.set(null);
    await this.showToast('Reading session saved.');
    this.navCtrl.back();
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

  ngOnDestroy() {
    this.stopAll();
  }
}