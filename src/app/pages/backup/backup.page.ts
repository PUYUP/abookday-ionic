import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal, WritableSignal } from '@angular/core';
import { RouterModule } from '@angular/router';
import { Network } from '@capacitor/network';
import { SocialLogin } from '@capgo/capacitor-social-login';
import { AlertController, IonicModule } from '@ionic/angular';
import { Subscription } from 'rxjs';
import { TableSyncState } from 'src/app/models/backup.model';
import { BackupService } from 'src/app/services/backup.service';
import { SupabaseService } from 'src/app/services/supabase.service';

@Component({
  selector: 'app-backup',
  templateUrl: './backup.page.html',
  styleUrls: ['./backup.page.scss'],
  standalone: true,
  imports: [
    IonicModule,
    CommonModule,
    RouterModule,
  ]
})
export class BackupPage implements OnInit {

  supabaseService = inject(SupabaseService);
  backupService = inject(BackupService);
  alertCtrl = inject(AlertController);

  showToolbarShadow: WritableSignal<boolean> = signal(false);
  isLoggedIn: WritableSignal<boolean> = signal(false);
  user: WritableSignal<any> = signal(null);
  loginLoading: WritableSignal<boolean> = signal(false);
  connected: WritableSignal<boolean> = signal(false);

  // backup purposes
  tables = signal<TableSyncState[]>([
    { table: 'books', label: 'Books', icon: 'book-outline', total: 0, synced: 0, status: 'idle' },
    { table: 'sessions', label: 'Sessions', icon: 'time-outline', total: 0, synced: 0, status: 'idle' },
    { table: 'configs', label: 'Configs', icon: 'settings-outline', total: 0, synced: 0, status: 'idle' },
    { table: 'hashtags', label: 'Hashtags', icon: 'pricetag-outline', total: 0, synced: 0, status: 'idle' },
    { table: 'book_hashtags', label: 'Book Hashtags', icon: 'pricetags-outline', total: 0, synced: 0, status: 'idle' },
  ]);

  isSyncing = signal(false);
  private sub?: Subscription;

  constructor() { }

  async ngOnInit() {
    this.loginLoading.set(true);

    const { connected } = await Network.getStatus();
    this.connected.set(connected);

    const session = await this.supabaseService.getSession();

    if (session) {
      this.isLoggedIn.set(true);
      this.user.set(await this.supabaseService.getUser());

      this.loginLoading.set(false);
    } else {
      this.loginLoading.set(false);
    }

    const counts = await this.backupService.getUnsyncedCounts();
    this.tables.update(ts => ts.map(t => ({ ...t, total: counts[t.table as keyof typeof counts] ?? 0 })));
  }

  ionViewDidEnter() {
    this.showToolbarShadow.set(true);
  }

  ngOnDestroy() {
    this.showToolbarShadow.set(false);
    this.sub?.unsubscribe();
  }

  /**
   * Login handler
   */
  async login() {
    try {
      const googleResult = await SocialLogin.login({
        provider: 'google',
        options: {}
      });

      if (googleResult && googleResult.result) {
        const { result } = googleResult;
        if (result.responseType === 'online') {
          if (result.idToken) {
            await this.handleSignInWithGoogle(result.idToken);
          } else {
            console.warn('Google online login returned without idToken');
          }
        } else {
          console.log('Google offline login, server auth code:', (result as any).serverAuthCode);
        }
      }
    } catch (error) {
      console.error('googleResult', error);
    }
  }

  /**
   * Sign in with Supabase using Google idToken
   */
  async handleSignInWithGoogle(idToken: string) {
    const { data, error } = await this.supabaseService.client.auth.signInWithIdToken({
      provider: 'google',
      token: idToken,
    });

    if (data) {
      this.isLoggedIn.set(true);
      this.loginLoading.set(false);
    }

    if (error) {
      console.error('error', error);
      this.loginLoading.set(false);
    }
  }

  get totalUnsynced() { return this.tables().reduce((s, t) => s + t.total, 0); }
  get totalSynced() { return this.tables().reduce((s, t) => s + (t.status === 'done' ? t.total : 0), 0); }
  get hasError() { return this.tables().some(t => t.status === 'error'); }
  get allDone() { return this.tables().every(t => t.status === 'done' || t.total === 0); }

  pct(t: TableSyncState) {
    return t.total === 0 ? 0 : Math.round((t.synced / t.total) * 100);
  }

  async sync() {
    if (this.isSyncing()) return;
    this.isSyncing.set(true);

    // Reset state
    this.tables.update(ts => ts.map(t => ({ ...t, synced: 0, status: t.total > 0 ? 'idle' : 'done' })));

    this.sub = this.backupService.progress$.subscribe(update => {
      this.tables.update(ts => ts.map(t => t.table === update.table ? { ...t, ...update } : t));
    });

    try {
      await this.backupService.syncAll();
    } catch { /* error sudah di-emit lewat progress$ */ }

    this.sub.unsubscribe();
    this.isSyncing.set(false);
  }

}
