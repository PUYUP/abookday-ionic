import { Component, inject, signal, WritableSignal } from '@angular/core';
import { Platform } from '@ionic/angular';
import { SocialLogin } from '@capgo/capacitor-social-login';
import { Store } from '@ngrx/store';
import { AppActions } from './states/actions/app.actions';
import { environment } from 'src/environments/environment';
import { SupabaseService } from './services/supabase.service';
import { Actions } from '@ngrx/effects';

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
  actions$ = inject(Actions);

  user: WritableSignal<any> = signal(null);

  constructor() {
    this.initializeApp();
  }

  initializeApp() {
    this.platform.ready().then(async () => {
      this.store.dispatch(AppActions.loadApps());
      this.store.dispatch(AppActions.loadConfigs());
      this.initializeSocialLogin();

      const user = await this.supabaseService.getUser();
      this.user.set(user);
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
