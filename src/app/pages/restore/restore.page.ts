import { CommonModule } from '@angular/common';
import { Component, inject, OnDestroy, OnInit, signal, WritableSignal } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { Network } from '@capacitor/network';
import { Toast } from '@capacitor/toast';
import { SocialLogin } from '@capgo/capacitor-social-login';
import { AlertController, IonicModule, NavController } from '@ionic/angular';
import { Subscription } from 'rxjs';
import { DataCounts, TableSyncState } from 'src/app/models/backup.model';
import { BackupService } from 'src/app/services/backup.service';
import { SupabaseService } from 'src/app/services/supabase.service';

@Component({
  selector: 'app-restore',
  templateUrl: './restore.page.html',
  styleUrls: ['./restore.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule, RouterModule],
})
export class RestorePage implements OnInit, OnDestroy {

  supabaseService = inject(SupabaseService);
  backupService = inject(BackupService);
  alertCtrl = inject(AlertController);
  navCtrl = inject(NavController);
  router = inject(Router);

  showToolbarShadow: WritableSignal<boolean> = signal(false);
  isLoggedIn: WritableSignal<boolean> = signal(false);
  user: WritableSignal<any> = signal(null);
  loginLoading: WritableSignal<boolean> = signal(false);
  connected: WritableSignal<boolean> = signal(false);

  isSyncing = signal(false);
  isLoadingServerCounts = signal(false);

  localCounts = signal<DataCounts>({ books: 0, sessions: 0, configs: 0 });
  serverCounts = signal<DataCounts>({ books: 0, sessions: 0, configs: 0 });

  tables = signal<TableSyncState[]>([
    { table: 'books', label: 'Books', icon: 'book-outline', total: 0, synced: 0, status: 'idle' },
    { table: 'sessions', label: 'Sessions', icon: 'time-outline', total: 0, synced: 0, status: 'idle' },
    { table: 'configs', label: 'Configs', icon: 'settings-outline', total: 0, synced: 0, status: 'idle' },
    { table: 'hashtags', label: 'Hashtags', icon: 'pricetag-outline', total: 0, synced: 0, status: 'idle' },
    { table: 'book_hashtags', label: 'Book Hashtags', icon: 'pricetags-outline', total: 0, synced: 0, status: 'idle' },
    { table: 'notes', label: 'Thoughts', icon: 'chatbox-ellipses-outline', total: 0, synced: 0, status: 'idle' },
  ]);

  private sub?: Subscription;

  // Flag: apakah restore sudah selesai dan sudah navigate.
  // Di-reset setiap kali masuk halaman agar tidak bouncing saat kembali.
  private didNavigateAfterRestore = false;

  async ngOnInit() {
    this.loginLoading.set(true);
    const session = await this.supabaseService.getSession();
    if (session) {
      this.isLoggedIn.set(true);
      this.user.set(await this.supabaseService.getUser());
    }
    this.loginLoading.set(false);

    const { connected } = await Network.getStatus();
    this.connected.set(connected);
  }

  ionViewDidEnter() {
    this.showToolbarShadow.set(true);
    // Reset flag setiap kali halaman aktif — supaya restore berikutnya bisa navigate
    this.didNavigateAfterRestore = false;
    this.loadCounts();
  }

  ionViewWillLeave() {
    this.showToolbarShadow.set(false);
    // Bersihkan subscription saat meninggalkan halaman
    // agar tidak ada event yang masuk saat halaman tidak aktif
    this._unsubscribe();
  }

  ngOnDestroy() {
    this._unsubscribe();
  }

  // ─── Load counts ─────────────────────────────────────────────────────

  private async loadCounts() {
    const [local, server] = await Promise.all([
      this.backupService.getUnsyncedCounts(),
      this.backupService.getServerCounts().catch((): DataCounts => ({})),
    ]);
    this.localCounts.set(local);
    this.serverCounts.set(server);

    this.tables.update(ts => ts.map(t => ({
      ...t,
      total: server[t.table] ?? 0,
    })));
  }

  async loadServerCounts() {
    this.isLoadingServerCounts.set(true);
    try {
      const server = await this.backupService.getServerCounts();
      this.serverCounts.set(server);
      this.tables.update(ts => ts.map(t => ({
        ...t,
        total: server[t.table] ?? 0,
      })));
    } catch (e: any) {
      await Toast.show({ text: e.message, duration: 'short' });
    } finally {
      this.isLoadingServerCounts.set(false);
    }
  }

  // ─── Auth ─────────────────────────────────────────────────────────────

  async login() {
    try {
      const googleResult = await SocialLogin.login({ provider: 'google', options: {} });
      if (googleResult?.result) {
        const { result } = googleResult;
        if (result.responseType === 'online' && result.idToken) {
          await this.handleSignInWithGoogle(result.idToken);
        }
      }
    } catch (error) {
      console.error('googleResult', error);
    }
  }

  async handleSignInWithGoogle(idToken: string) {
    const { data, error } = await this.supabaseService.client.auth.signInWithIdToken({
      provider: 'google',
      token: idToken,
    });
    if (data) {
      this.isLoggedIn.set(true);
      this.loginLoading.set(false);
      this.loadCounts();
    }
    if (error) { console.error(error); this.loginLoading.set(false); }
  }

  // ─── Restore ──────────────────────────────────────────────────────────

  pct(t: TableSyncState) {
    return t.total === 0 ? 0 : Math.round((t.synced / t.total) * 100);
  }

  async restore() {
    if (this.isSyncing()) return;

    const alert = await this.alertCtrl.create({
      header: 'Restore',
      message: 'Data in local will be replaced with data from server. Continue?',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        { text: 'Restore', role: 'confirm' },
      ],
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    if (role !== 'confirm') return;

    this.isSyncing.set(true);
    this.didNavigateAfterRestore = false;

    // Reset hanya synced & status — total tetap dari serverCounts
    this.tables.update(ts => ts.map(t => ({
      ...t,
      synced: 0,
      status: (t.total > 0 ? 'idle' : 'done') as TableSyncState['status'],
    })));

    this._unsubscribe();
    this.sub = this.backupService.progress$.subscribe(update => {
      this.tables.update(ts => ts.map(t =>
        t.table === update.table ? { ...t, ...update } : t
      ));
    });

    try {
      await this.backupService.restoreAll();

      // Navigate hanya sekali, hanya setelah restoreAll() selesai penuh
      if (!this.didNavigateAfterRestore) {
        this.didNavigateAfterRestore = true;
        setTimeout(() => {
          this.router.navigate(['/tabs/tab1'], {
            queryParams: { refresh: Date.now() },
            replaceUrl: true,
          });
        }, 800);
      }
    } catch (e: any) {
      await Toast.show({ text: e.message, duration: 'short', position: 'bottom' });
    } finally {
      this._unsubscribe();
      this.isSyncing.set(false);
    }
  }

  // ─── Helpers ──────────────────────────────────────────────────────────

  private _unsubscribe() {
    this.sub?.unsubscribe();
    this.sub = undefined;
  }
}