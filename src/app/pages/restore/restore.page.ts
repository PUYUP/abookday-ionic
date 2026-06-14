import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal, WritableSignal } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { Toast } from '@capacitor/toast';
import { SocialLogin } from '@capgo/capacitor-social-login';
import { AlertController, IonicModule, NavController } from '@ionic/angular';
import { Subscription } from 'rxjs';
import { TableSyncState } from 'src/app/models/backup.model';
import { BackupService } from 'src/app/services/backup.service';
import { SupabaseService } from 'src/app/services/supabase.service';

@Component({
  selector: 'app-restore',
  templateUrl: './restore.page.html',
  styleUrls: ['./restore.page.scss'],
  standalone: true,
  imports: [
    IonicModule,
    CommonModule,
    RouterModule,
  ]
})
export class RestorePage implements OnInit {

  supabaseService = inject(SupabaseService);
  backupService = inject(BackupService);
  alertCtrl = inject(AlertController);
  navCtrl = inject(NavController);
  router = inject(Router);

  showToolbarShadow: WritableSignal<boolean> = signal(false);
  isLoggedIn: WritableSignal<boolean> = signal(false);
  user: WritableSignal<any> = signal(null);
  loginLoading: WritableSignal<boolean> = signal(false);

  isSyncing = signal(false);
  private sub?: Subscription;

  // backup purposes
  tables = signal<TableSyncState[]>([
    { table: 'books', label: 'Books', icon: 'book-outline', total: 0, synced: 0, status: 'idle' },
    { table: 'sessions', label: 'Sessions', icon: 'time-outline', total: 0, synced: 0, status: 'idle' },
    { table: 'configs', label: 'Configs', icon: 'settings-outline', total: 0, synced: 0, status: 'idle' },
  ]);

  constructor() { }

  async ngOnInit() {
    this.loginLoading.set(true);

    const session = await this.supabaseService.getSession();

    if (session) {
      this.isLoggedIn.set(true);
      this.user.set(await this.supabaseService.getUser());

      this.loginLoading.set(false);
    } else {
      this.loginLoading.set(false);
    }
  }

  ionViewDidEnter() {
    this.showToolbarShadow.set(true);
  }

  ngOnDestroy() {
    this.showToolbarShadow.set(false);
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

  pct(t: TableSyncState) {
    return t.total === 0 ? 0 : Math.round((t.synced / t.total) * 100);
  }

  /**
   * Restore handler
   */
  async restore() {
    if (this.isSyncing()) return;

    const confirm = await this.alertCtrl.create({
      header: 'Restore',
      message: 'Data in local will be replaced with data from server. Continue?',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        { text: 'Restore', role: 'confirm' },
      ],
    });
    await confirm.present();
    const { role } = await confirm.onDidDismiss();
    if (role !== 'confirm') return;

    this.isSyncing.set(true);

    // Reset state
    this.tables.update(ts => ts.map(t => ({ ...t, synced: 0, status: t.total > 0 ? 'idle' : 'done' })));

    this.sub = this.backupService.progress$.subscribe(update => {
      this.tables.update(ts => ts.map(t => t.table === update.table ? { ...t, ...update } : t));

      if (update.status == 'done') {
        this.router.navigate(['/tabs/tab1'], {
          queryParams: { refresh: Date.now() },
          queryParamsHandling: 'merge'
        });
      }
    });

    try {
      await this.backupService.restoreAll();
    } catch (e: any) {
      await Toast.show({
        text: e.message,
        duration: 'short',
        position: 'bottom',
      });
    } finally {
      this.isSyncing.set(false);
    }
  }

}
