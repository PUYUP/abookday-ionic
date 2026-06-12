import { Component, inject } from '@angular/core';
import { Platform } from '@ionic/angular';
import { SQLiteService } from './services/sqlite.service';
import { Store } from '@ngrx/store';
import { AppActions } from './states/actions/app.actions';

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
    });
  }

}
