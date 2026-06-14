import { Injectable, NgZone, OnDestroy, signal, WritableSignal } from '@angular/core';
import { Subject } from 'rxjs';

export type SpeechError =
    | 'not-supported'
    | 'permission-denied'
    | 'no-speech'
    | 'network'
    | 'aborted'
    | 'audio-capture'
    | 'service-not-allowed'
    | 'unknown';

export type SpeechStatus = 'idle' | 'listening' | 'paused' | 'error' | 'stopping';

export interface SpeechConfig {
    lang?: string;
    continuous?: boolean;
    interimResults?: boolean;
    maxAlternatives?: number;
    /** Auto-restart when recognition ends unexpectedly (default: true) */
    autoRestart?: boolean;
    /** Max auto-restart attempts before giving up (default: 5) */
    maxRestartAttempts?: number;
    /** Minimum confidence threshold 0–1 (default: 0) */
    minConfidence?: number;
}

const DEFAULT_CONFIG: Required<SpeechConfig> = {
    lang: 'id-ID',
    continuous: true,
    interimResults: true,
    maxAlternatives: 3,
    autoRestart: true,
    maxRestartAttempts: 5,
    minConfidence: 0,
};

@Injectable({ providedIn: 'root' })
export class WebSpeechService implements OnDestroy {
    /** Accumulated final transcript across restarts */
    readonly finalTranscript: WritableSignal<string> = signal('');

    /** Live interim (unstable) text currently being spoken */
    readonly interimTranscript: WritableSignal<string> = signal('');

    /** Combined display text: final + interim */
    readonly displayTranscript: WritableSignal<string> = signal('');

    readonly status: WritableSignal<SpeechStatus> = signal('idle');
    readonly lastError: WritableSignal<SpeechError | null> = signal(null);
    readonly errorMessage: WritableSignal<string> = signal('');
    readonly currentLang: WritableSignal<string> = signal('id-ID');

    /** Emits each time a final sentence/phrase is committed */
    readonly onFinalResult$ = new Subject<string>();

    static isSupported(): boolean {
        return !!(
            (window as any).SpeechRecognition ||
            (window as any).webkitSpeechRecognition
        );
    }

    private recognition: any = null;
    private config: Required<SpeechConfig> = { ...DEFAULT_CONFIG };
    private restartCount = 0;
    private restartTimer: any = null;
    private intentionallyStopped = false;
    private isStarting = false;

    /**
     * Chrome Android mengirim ulang SEMUA results setiap event (bukan incremental).
     * Kita track index terakhir yang sudah diproses agar tidak duplikat.
     *
     * Chrome Desktop mengirim hanya results baru (resultIndex bergerak maju).
     * Dengan pendekatan ini kedua perilaku ditangani dengan benar.
     */
    private lastProcessedIndex = 0;

    /**
     * Menyimpan final text yang sudah dikonfirmasi per-session recognition.
     * Di-reset setiap kali recognition restart agar tidak tumpuk antar session.
     */
    private sessionFinalText = '';

    constructor(private ngZone: NgZone) { }

    // ─────────────────────────────────────────────
    // Public API
    // ─────────────────────────────────────────────

    async checkMicPermission(): Promise<PermissionState | 'unsupported'> {
        if (!navigator.permissions) return 'unsupported';
        try {
            const result = await navigator.permissions.query({
                name: 'microphone' as PermissionName,
            });
            return result.state;
        } catch {
            return 'unsupported';
        }
    }

    async requestMicPermission(): Promise<boolean> {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            stream.getTracks().forEach((t) => t.stop());
            return true;
        } catch (err: any) {
            const errorName = err?.name ?? '';
            if (errorName === 'NotAllowedError' || errorName === 'PermissionDeniedError') {
                this.setError('permission-denied', 'Microphone permission denied by user.');
            } else {
                this.setError('audio-capture', 'Microphone could not be accessed.');
            }
            return false;
        }
    }

    async start(config?: Partial<SpeechConfig>): Promise<boolean> {
        if (!WebSpeechService.isSupported()) {
            this.setError('not-supported', 'This browser does not support Speech Recognition.');
            return false;
        }

        if (this.isStarting || this.status() === 'listening') return false;

        if (config) {
            this.config = { ...DEFAULT_CONFIG, ...config };
        }

        this.currentLang.set(this.config.lang);
        this.intentionallyStopped = false;
        this.restartCount = 0;

        return this.startInternal();
    }

    pause() {
        if (this.status() !== 'listening') return;
        this.intentionallyStopped = true;
        this.status.set('paused');
        this.recognition?.stop();
    }

    resume() {
        if (this.status() !== 'paused') return;
        this.intentionallyStopped = false;
        this.startInternal();
    }

    stop(): Promise<void> {
        this.intentionallyStopped = true;
        this.clearRestartTimer();
        this.interimTranscript.set('');
        this.updateDisplay();

        if (!this.recognition || this.status() === 'idle' || this.status() === 'stopping') {
            this.status.set('idle');
            this.isStarting = false;
            return Promise.resolve();
        }

        return new Promise<void>((resolve) => {
            const timeout = setTimeout(() => {
                this.status.set('idle');
                this.isStarting = false;
                resolve();
            }, 500);

            const originalOnEnd = this.recognition.onend;
            this.recognition.onend = (event: any) => {
                clearTimeout(timeout);
                if (originalOnEnd) originalOnEnd.call(this.recognition, event);
                this.status.set('idle');
                this.isStarting = false;
                resolve();
            };

            this.status.set('stopping');
            try {
                this.recognition.stop();
            } catch {
                clearTimeout(timeout);
                this.status.set('idle');
                this.isStarting = false;
                resolve();
            }
        });
    }

    async reset(): Promise<void> {
        await this.stop();
        this.finalTranscript.set('');
        this.interimTranscript.set('');
        this.displayTranscript.set('');
        this.lastError.set(null);
        this.errorMessage.set('');
        this.restartCount = 0;
        this.isStarting = false;
        this.sessionFinalText = '';
        this.lastProcessedIndex = 0;
        this.status.set('idle');
    }

    async restart(config?: Partial<SpeechConfig>): Promise<boolean> {
        await this.stop();
        return this.start(config ?? this.config);
    }

    async switchLang(lang: string): Promise<void> {
        const wasListening = this.status() === 'listening';
        if (wasListening) this.stop();

        this.config.lang = lang;
        this.currentLang.set(lang);

        if (wasListening) {
            await this.delayMs(200);
            this.start({ ...this.config, lang });
        }
    }

    commitInterim() {
        const interim = this.interimTranscript();
        if (!interim.trim()) return;
        this.appendFinal(interim);
        this.interimTranscript.set('');
        this.updateDisplay();
    }

    appendText(text: string) {
        this.appendFinal(text);
        this.updateDisplay();
    }

    // ─────────────────────────────────────────────
    // Internal
    // ─────────────────────────────────────────────

    private async startInternal(): Promise<boolean> {
        this.isStarting = true;
        // Reset tracking per session baru
        this.lastProcessedIndex = 0;
        this.sessionFinalText = '';

        try {
            this.buildRecognition();
            this.recognition.start();
            return true;
        } catch (err: any) {
            this.isStarting = false;
            console.error('[WebSpeech] start error:', err);
            if (err?.name === 'InvalidStateError') return true;
            this.setError('unknown', 'Failed to start speech recognition.');
            return false;
        }
    }

    private buildRecognition() {
        const SpeechAPI =
            (window as any).SpeechRecognition ||
            (window as any).webkitSpeechRecognition;

        if (this.recognition) {
            this.detachHandlers();
        }

        const rec = new SpeechAPI();
        rec.lang = this.config.lang;
        rec.continuous = this.config.continuous;
        rec.interimResults = this.config.interimResults;
        rec.maxAlternatives = this.config.maxAlternatives;

        rec.onstart = this.onStart.bind(this);
        rec.onresult = this.onResult.bind(this);
        rec.onerror = this.onError.bind(this);
        rec.onend = this.onEnd.bind(this);
        rec.onspeechstart = () => this.ngZone.run(() => { });
        rec.onspeechend = () => this.ngZone.run(() => { });

        this.recognition = rec;
    }

    private onStart() {
        this.ngZone.run(() => {
            this.isStarting = false;
            this.status.set('listening');
            this.lastError.set(null);
            this.errorMessage.set('');
        });
    }

    private onResult(event: any) {
        this.ngZone.run(() => {
            /**
             * Perbedaan perilaku browser:
             *
             * Chrome Desktop:
             *   - event.resultIndex bergerak maju
             *   - Hanya mengirim results baru sejak event terakhir
             *   - Aman diiterasi dari event.resultIndex
             *
             * Chrome Android:
             *   - event.resultIndex selalu 0
             *   - Mengirim ULANG semua results dari awal setiap event
             *   - Harus diiterasi dari lastProcessedIndex agar tidak duplikat
             *
             * Solusi: pakai MAX(event.resultIndex, lastProcessedIndex)
             * sehingga kedua perilaku tertangani tanpa branch khusus per platform.
             */
            const startIndex = Math.max(event.resultIndex, this.lastProcessedIndex);

            let newFinalText = '';
            let interim = '';

            for (let i = startIndex; i < event.results.length; i++) {
                const result = event.results[i];
                const best = result[0];
                const confidence = best.confidence ?? 1;

                if (result.isFinal) {
                    if (confidence >= this.config.minConfidence) {
                        newFinalText += (newFinalText ? ' ' : '') + best.transcript.trim();
                    }
                    // Maju pointer — hasil ini sudah final, tidak perlu diproses ulang
                    this.lastProcessedIndex = i + 1;
                } else {
                    // Interim selalu dari index terkini (bisa berubah-ubah)
                    interim += best.transcript;
                }
            }

            if (newFinalText) {
                // Akumulasi dalam session
                this.sessionFinalText += (this.sessionFinalText ? ' ' : '') + newFinalText;
                // Update signal dengan teks session saat ini
                // (bukan append ke finalTranscript agar tidak tumpuk antar restart)
                const accumulated = this.finalTranscript();
                const separator = accumulated && !accumulated.endsWith(' ') ? ' ' : '';
                this.finalTranscript.set((accumulated + separator + newFinalText).trim());
                this.onFinalResult$.next(newFinalText.trim());
            }

            this.interimTranscript.set(interim.trim());
            this.updateDisplay();
        });
    }

    private onError(event: any) {
        this.ngZone.run(() => {
            this.isStarting = false;
            const code: SpeechError = this.mapError(event.error);
            const isFatal = !['no-speech', 'aborted'].includes(code);

            if (isFatal) {
                this.setError(code, this.errorLabel(code));
                this.status.set('error');
            } else {
                console.warn('[WebSpeech] non-fatal error:', code);
            }
        });
    }

    private onEnd() {
        this.ngZone.run(() => {
            this.isStarting = false;
            this.interimTranscript.set('');
            this.updateDisplay();

            if (this.intentionallyStopped) {
                if (this.status() !== 'paused') {
                    this.status.set('idle');
                }
                return;
            }

            const inErrorState = this.status() === 'error';

            if (!this.config.autoRestart) {
                this.status.set('idle');
                return;
            }

            if (!inErrorState && this.restartCount < this.config.maxRestartAttempts) {
                this.restartCount++;
                const delay = Math.min(300 * this.restartCount, 2000);
                // lastProcessedIndex dan sessionFinalText TIDAK di-reset di sini
                // agar teks yang sudah final tidak hilang saat auto-restart
                this.restartTimer = setTimeout(() => this.startInternal(), delay);
            } else if (this.restartCount >= this.config.maxRestartAttempts) {
                this.setError('network', 'Connection is unstable. Please try again.');
                this.status.set('error');
            } else {
                this.status.set('idle');
            }
        });
    }

    private detachHandlers() {
        if (!this.recognition) return;
        this.recognition.onstart = null;
        this.recognition.onresult = null;
        this.recognition.onerror = null;
        this.recognition.onend = null;
        this.recognition.onspeechstart = null;
        this.recognition.onspeechend = null;
        try { this.recognition.abort(); } catch { /* noop */ }
    }

    private appendFinal(text: string) {
        const current = this.finalTranscript();
        const separator = current && !current.endsWith(' ') ? ' ' : '';
        this.finalTranscript.set((current + separator + text).trim());
    }

    private updateDisplay() {
        const final = this.finalTranscript();
        const interim = this.interimTranscript();
        const separator = final && interim ? ' ' : '';
        this.displayTranscript.set((final + separator + interim).trim());
    }

    private setError(code: SpeechError, message: string) {
        this.lastError.set(code);
        this.errorMessage.set(message);
    }

    private clearRestartTimer() {
        if (this.restartTimer) {
            clearTimeout(this.restartTimer);
            this.restartTimer = null;
        }
    }

    private delayMs(ms: number) {
        return new Promise((r) => setTimeout(r, ms));
    }

    private mapError(error: string): SpeechError {
        const map: Record<string, SpeechError> = {
            'not-allowed': 'permission-denied',
            'permission-denied': 'permission-denied',
            'no-speech': 'no-speech',
            network: 'network',
            aborted: 'aborted',
            'audio-capture': 'audio-capture',
            'service-not-allowed': 'service-not-allowed',
        };
        return map[error] ?? 'unknown';
    }

    private errorLabel(code: SpeechError): string {
        const labels: Record<SpeechError, string> = {
            'not-supported': 'This browser does not support Speech Recognition.',
            'permission-denied': 'Microphone permission denied. Enable it in your browser settings.',
            'no-speech': 'No speech was detected.',
            network: 'Network error. Please check your internet connection.',
            aborted: 'Speech recognition was stopped.',
            'audio-capture': 'Microphone could not be accessed.',
            'service-not-allowed': 'Speech service is not allowed.',
            unknown: 'An unknown error occurred.',
        };
        return labels[code] ?? 'An error occurred.';
    }

    ngOnDestroy() {
        this.clearRestartTimer();
        this.detachHandlers();
        this.onFinalResult$.complete();
    }
}