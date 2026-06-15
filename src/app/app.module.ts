import { APP_INITIALIZER, CUSTOM_ELEMENTS_SCHEMA, importProvidersFrom, NgModule, provideZoneChangeDetection, isDevMode } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { RouteReuseStrategy, RouterModule } from '@angular/router';

import { IonicModule, IonicRouteStrategy } from '@ionic/angular';

import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { InitializeAppService } from './services/initialize.app.service';
import { Capacitor } from '@capacitor/core';
import { defineCustomElements } from '@ionic/pwa-elements/loader';
import { defineCustomElements as jeepSqlite } from 'jeep-sqlite/loader';
import { SQLiteService } from './services/sqlite.service';
import { StorageService } from './services/storage.service';
import { DbnameVersionService } from './services/dbname-version.service';
import { BookService } from './services/book.service';
import { StoreModule } from '@ngrx/store';
import { EffectsModule } from '@ngrx/effects';
import { bookReducer } from './states/reducers/book.reducer';
import { BookEffects } from './states/effects/book.effects';
import { CoverDbService } from './services/cover-db.service';
import { ColorPickerModule } from '@iplab/ngx-color-picker';
import { provideAnimations } from '@angular/platform-browser/animations';
import { sessionReducer } from './states/reducers/session.reducer';
import { SessionEffects } from './states/effects/session.effects';
import { SessionService } from './services/session.service';
import { AppService } from './services/app.service';
import { appReducer } from './states/reducers/app.reducer';
import { AppEffects } from './states/effects/app.effects';
import { ServiceWorkerModule } from '@angular/service-worker';
import { HashtagService } from './services/hashtags.service';
import { AsyncPipe } from '@angular/common';


// --> Below only required if you want to use a web platform
const platform = Capacitor.getPlatform();
if (platform === "web") {
  // Web platform
  // required for toast component in Browser
  defineCustomElements(window);

  // required for jeep-sqlite Stencil component
  // to use a SQLite database in Browser
  jeepSqlite(window);

  window.addEventListener('DOMContentLoaded', async () => {
    const jeepEl = document.createElement("jeep-sqlite");
    document.body.appendChild(jeepEl);
    await customElements.whenDefined('jeep-sqlite');
    jeepEl.autoSave = true;
  });
}
// Above only required if you want to use a web platform <--

// Define the APP_INITIALIZER factory
export function initializeFactory(init: InitializeAppService) {
  return () => init.initializeApp();
}

@NgModule({
  declarations: [AppComponent],
  imports: [
    BrowserModule,
    IonicModule.forRoot({ mode: 'md' }),
    AppRoutingModule,
    AsyncPipe,
    StoreModule.forRoot({
      book: bookReducer,
      session: sessionReducer,
      app: appReducer,
    }, {}),
    EffectsModule.forRoot([
      BookEffects,
      SessionEffects,
      AppEffects,
    ]),

    ServiceWorkerModule.register('ngsw-worker.js', {
      enabled: !isDevMode(),
      // Register the ServiceWorker as soon as the application is stable
      // or after 30 seconds (whichever comes first).
      registrationStrategy: 'registerWhenStable:30000'
    }),

    ServiceWorkerModule.register('ngsw-worker.js', {
      enabled: !isDevMode(),
      // Register the ServiceWorker as soon as the application is stable
      // or after 30 seconds (whichever comes first).
      registrationStrategy: 'registerWhenStable:30000'
    })
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  providers: [
    provideAnimations(),
    provideZoneChangeDetection(),
    CoverDbService,
    SQLiteService,
    InitializeAppService,
    StorageService,
    BookService,
    SessionService,
    AppService,
    DbnameVersionService,
    HashtagService,
    importProvidersFrom(ColorPickerModule),
    RouterModule,
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    { provide: APP_INITIALIZER, useFactory: initializeFactory, deps: [InitializeAppService], multi: true }
  ],
  bootstrap: [AppComponent],
})
export class AppModule { }
