import { inject, Injectable, isDevMode, signal } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';
import { Capacitor } from '@capacitor/core';
import { AlertController, ToastController } from '@ionic/angular';
import { Actions, ofType } from '@ngrx/effects';
import { filter } from 'rxjs';
import { BookActions } from '../states/actions/book.actions';

const UPDATE_CHECK_MS = 60 * 60 * 1000;
const LOCK = 'abookday_db';
const LOCK_WAIT_MS = 2000;

interface InstallPromptEvent extends Event {
    prompt(): Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

// The browser can offer this before Angular has started
const installPrompt = signal<InstallPromptEvent | null>(null);
window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt.set(event as InstallPromptEvent);
});
window.addEventListener('appinstalled', () => installPrompt.set(null));

/**
 * The browser keeps the whole database in memory and writes it back as one file,
 * so two open tabs would overwrite each other. Only one may use it at a time.
 * Resolves once this tab has it; otherwise the reader is sent to in-use.html.
 */
export async function claimDatabase(): Promise<void> {
    if (Capacitor.isNativePlatform() || !navigator.locks) return;

    const takeover = sessionStorage.getItem('takeover') === '1';
    sessionStorage.removeItem('takeover');

    const leave = () => {
        sessionStorage.setItem('returnTo', location.pathname + location.search);
        location.replace('/in-use.html');
    };

    await new Promise<void>((resolve) => {
        const hold = () => {
            resolve();
            return new Promise<void>(() => { }); // until the tab closes
        };
        // after a reload the previous page may need a moment to let go
        const options: LockOptions = takeover ? { steal: true } : { signal: AbortSignal.timeout(LOCK_WAIT_MS) };
        // rejects when it took too long, or later when another tab takes over
        navigator.locks.request(LOCK, options, hold).catch(leave);
    });
}

/** Installing, updating and offline use of the web app. Does nothing in the native apps. */
@Injectable({ providedIn: 'root' })
export class PwaService {

    private updates = inject(SwUpdate, { optional: true });
    private actions$ = inject(Actions);
    private toastCtrl = inject(ToastController);
    private alertCtrl = inject(AlertController);

    private readonly isWeb = !Capacitor.isNativePlatform();
    private readonly isInstalled = matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
    // iPads identify themselves as a Mac with a touch screen
    private readonly isIos = /iphone|ipad|ipod/i.test(navigator.userAgent)
        || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

    canInstall(): boolean {
        return this.isWeb && !this.isInstalled && (!!installPrompt() || this.isIos);
    }

    init() {
        if (!this.isWeb) return;
        this.watchUpdates();
        this.watchConnection();

        // Without this the browser may clear the reading data when space runs low.
        // Asked once there is something to keep, since some browsers show a question.
        if (this.isInstalled) this.keepData();
        this.actions$.pipe(ofType(BookActions.addBookSuccess)).subscribe(() => this.keepData());
    }

    async install() {
        const prompt = installPrompt();
        if (prompt) {
            await prompt.prompt();
            await prompt.userChoice;
            installPrompt.set(null); // can be used only once
            return;
        }
        const alert = await this.alertCtrl.create({
            header: 'Install A Book Day',
            message: 'Tap the Share button of your browser, then choose "Add to Home Screen".',
            buttons: ['OK'],
        });
        await alert.present();
    }

    private async keepData() {
        try {
            if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
        } catch (error) {
            console.warn('Persistent storage is not available:', error);
        }
    }

    private watchUpdates() {
        const updates = this.updates;
        if (!updates?.isEnabled || isDevMode()) return;

        updates.versionUpdates.pipe(filter(event => event.type === 'VERSION_READY')).subscribe(async () => {
            const toast = await this.toastCtrl.create({
                message: 'A new version is ready.',
                position: 'top',
                buttons: [
                    { text: 'Later', role: 'cancel' },
                    { text: 'Update', handler: () => location.reload() },
                ],
            });
            await toast.present();
        });
        // files of the running version are gone, so it cannot continue
        updates.unrecoverable.subscribe(() => location.reload());

        // an installed app can stay open for days
        let lastCheck = Date.now();
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState !== 'visible' || Date.now() - lastCheck < UPDATE_CHECK_MS) return;
            lastCheck = Date.now();
            updates.checkForUpdate().catch(() => undefined); // offline
        });
    }

    private watchConnection() {
        window.addEventListener('offline', async () => {
            const toast = await this.toastCtrl.create({
                message: "You're offline. What you add is kept on this device.",
                position: 'top',
                duration: 4000,
            });
            await toast.present();
        });
    }
}
