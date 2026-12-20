import { Component, inject, signal, WritableSignal } from '@angular/core';
import { Platform } from '@ionic/angular';
import { SocialLogin } from '@capgo/capacitor-social-login';
import { select, Store } from '@ngrx/store';
import { AppActions } from './states/actions/app.actions';
import { environment } from 'src/environments/environment';
import { SupabaseService } from './services/supabase.service';
import { PwaService } from './services/pwa.service';
import { BackupService } from './services/backup.service';
import { Network } from '@capacitor/network';
import { Actions } from '@ngrx/effects';
import { Observable } from 'rxjs';
import { AppState } from './states/reducers/app.reducer';
import { selectProfile } from './states/selectors/app.selectors';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  standalone: false,
})
export class AppComponent {

  platform = inject(Platform);
  store = inject(Store);
  supabaseService = inject(SupabaseService);
  backupService = inject(BackupService);
  pwa = inject(PwaService);
  actions$ = inject(Actions);
  profile$!: Observable<AppState['profile'] | null>;

  user: WritableSignal<any> = signal(null);

  constructor() {
    this.initializeApp();
    this.pwa.init();
    this.profile$ = this.store.pipe(select(selectProfile));
  }

  initializeApp() {
    this.platform.ready().then(async () => {
      this.initializeSocialLogin();

      const user = await this.supabaseService.getUser();
      this.user.set(user);

      if (user) {
        this.store.dispatch(AppActions.loadProfile({ userId: user?.id }));
      }

      // send changes made while offline
      this.backupService.autoSync();
      Network.addListener('networkStatusChange', ({ connected }) => {
        if (connected) this.backupService.autoSync();
      });
    });
  }

  async initializeSocialLogin() {
    await SocialLogin.initialize({
      google: {
        webClientId: environment.GOOGLE_CLIENT_ID,        // Required for Android and Web
        mode: 'online',  // 'online' or 'offline'
      }
    });
  }

}
