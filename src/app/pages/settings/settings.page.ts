import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal, WritableSignal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AlertController, IonicModule, LoadingController, NavController } from '@ionic/angular';
import { select, Store } from '@ngrx/store';
import { combineLatest, map } from 'rxjs';
import { EntityUpgradeStatements } from 'src/app/db/upgrades/entity.upgrade.statements';
import { SQLiteService } from 'src/app/services/sqlite.service';
import { StorageService } from 'src/app/services/storage.service';
import { AppActions } from 'src/app/states/actions/app.actions';
import { selectConfigs } from 'src/app/states/selectors/app.selectors';

@Component({
  selector: 'app-settings',
  templateUrl: './settings.page.html',
  styleUrls: ['./settings.page.scss'],
  standalone: true,
  imports: [
    IonicModule,
    CommonModule,
    RouterModule,
    FormsModule,
    ReactiveFormsModule,
  ]
})
export class SettingsPage implements OnInit {

  store = inject(Store);
  navCtrl = inject(NavController);
  sqlService = inject(SQLiteService);
  alertCtrl = inject(AlertController);
  storageService = inject(StorageService);
  router = inject(Router);
  loadingCtrl = inject(LoadingController);

  showToolbarShadow: WritableSignal<boolean> = signal(false);
  form: FormGroup = new FormGroup({
    dailyTargetSeconds: new FormControl(null, [Validators.required]),
  });

  cl$ = combineLatest({
    configs: this.store.pipe(select(selectConfigs)),
  }).pipe(
    map(({ configs }) => ({ configs }))
  );

  constructor() {
    this.cl$.pipe(takeUntilDestroyed()).subscribe(action => {
      if (action.configs) {
        this.form.patchValue({
          dailyTargetSeconds: Math.round(action.configs.result?.dailyTargetSeconds / 60),
        });
      }
    });
  }

  ngOnInit() {
    this.store.dispatch(AppActions.loadConfigs());
  }

  ionViewDidEnter() {
    this.showToolbarShadow.set(true);
  }

  ngOnDestroy() {
    this.showToolbarShadow.set(false);
  }

  onSubmit() {
    this.store.dispatch(AppActions.updateConfigs({
      updates: { dailyTargetSeconds: this.form.value.dailyTargetSeconds * 60 }
    }));

    this.navCtrl.back();
  }

  /**
   * Reset database
   */
  async resetDB() {
    const alert = await this.alertCtrl.create({
      header: 'Reset Database',
      message: 'Are you sure you want to reset database?',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        { text: 'Reset', role: 'confirm' },
      ],
    });

    await alert.present();
    const { role } = await alert.onDidDismiss();

    if (role !== 'confirm') return;

    // Tampilkan loading dulu agar user tahu proses sedang berjalan
    const loading = await this.loadingCtrl.create({ message: 'Resetting database...' });
    await loading.present();

    try {
      const entity = new EntityUpgradeStatements();

      const freshDb = await this.sqlService.resetDatabase('abookday_db', {
        database: 'abookday_db',
        upgrade: entity.userUpgrades,
      });

      await this.storageService.reinitializeServices(freshDb);
      console.log('[resetDB] done');

      await loading.dismiss();

      const successAlert = await this.alertCtrl.create({
        header: 'Reset Database',
        message: 'Database has been reset successfully. You can restore your database from cloud backup if you have one.',
        buttons: [{
          text: 'OK',
          handler: () => {
            setTimeout(() => {
              this.navCtrl.navigateRoot('/tabs/tab1', {
                queryParams: { refresh: Date.now() },
              });
            }, 800);
          }
        }],
      });

      await successAlert.present();

    } catch (e) {
      await loading.dismiss();
      console.error('[resetDB] error:', e);

      const errorAlert = await this.alertCtrl.create({
        header: 'Error',
        message: 'Failed to reset database. Please try again.',
        buttons: ['OK'],
      });
      await errorAlert.present();
    }
  }

}
