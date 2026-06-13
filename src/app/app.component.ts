import { Component, inject } from '@angular/core';
import { Platform } from '@ionic/angular';
import { SocialLogin } from '@capgo/capacitor-social-login';
import { Store } from '@ngrx/store';
import { AppActions } from './states/actions/app.actions';
import { environment } from 'src/environments/environment';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  standalone: false,
})
export class AppComponent {

  platform = inject(Platform);
  store = inject(Store);

  constructor() {
    this.initializeApp();
  }

  initializeApp() {
    this.platform.ready().then(async () => {
      this.store.dispatch(AppActions.loadApps());
      this.store.dispatch(AppActions.loadConfigs());
      this.initializeSocialLogin();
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
