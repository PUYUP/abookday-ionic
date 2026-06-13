import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal, WritableSignal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { IonicModule, NavController } from '@ionic/angular';
import { select, Store } from '@ngrx/store';
import { combineLatest, map } from 'rxjs';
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

  ngOnInit() { }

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

}
