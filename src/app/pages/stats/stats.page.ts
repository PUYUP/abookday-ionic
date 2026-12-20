import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterModule } from '@angular/router';
import { AlertController, IonicModule } from '@ionic/angular';
import { Store } from '@ngrx/store';
import { format } from 'date-fns';
import { AppService } from 'src/app/services/app.service';
import { StatsService, YearStats } from 'src/app/services/stats.service';
import { AppActions } from 'src/app/states/actions/app.actions';
import { formatDuration } from 'src/app/utils/duration';

const GOAL_KEY = 'yearlyBookGoal';

@Component({
  selector: 'app-stats',
  templateUrl: './stats.page.html',
  standalone: true,
  imports: [IonicModule, RouterModule, DecimalPipe],
})
export class StatsPage {

  private stats = inject(StatsService);
  private app = inject(AppService);
  private store = inject(Store);
  private alertCtrl = inject(AlertController);

  readonly thisYear = new Date().getFullYear();
  readonly monthNames = Array.from({ length: 12 }, (_, month) => format(new Date(2026, month, 1), 'MMMM'));
  readonly duration = formatDuration;

  readonly data = signal<YearStats | null>(null);
  readonly firstYear = signal(this.thisYear);
  readonly goal = signal(0);
  readonly selected = signal<number | null>(null);

  private readonly highest = computed(() => Math.max(...(this.data()?.months ?? []).map(month => month.seconds), 1));

  async ionViewWillEnter() {
    this.firstYear.set(await this.stats.firstYear() ?? this.thisYear);
    const configs = await this.app.loadConfigs();
    this.goal.set(Number(configs[GOAL_KEY]) || 0);
    await this.show(this.data()?.year ?? this.thisYear);
  }

  async show(year: number) {
    const data = await this.stats.year(year);
    this.data.set(data);
    // start with the latest month that has something to tell
    const latest = data.months.map(month => month.seconds > 0).lastIndexOf(true);
    this.selected.set(latest >= 0 ? latest : null);
  }

  barHeight(seconds: number): number {
    return seconds / this.highest() * 100;
  }

  async editGoal() {
    const alert = await this.alertCtrl.create({
      header: 'Books this year',
      message: 'Only if you like one. Leave it empty for no goal.',
      inputs: [{ name: 'goal', type: 'number', min: 0, max: 999, value: this.goal() || '', placeholder: 'For example 12' }],
      buttons: [{ text: 'Cancel', role: 'cancel' }, { text: 'Save', role: 'confirm' }],
    });
    await alert.present();
    const { role, data } = await alert.onDidDismiss();
    if (role !== 'confirm') return;
    const goal = Math.min(999, Math.max(0, Math.round(Number(data?.values?.goal) || 0)));
    this.goal.set(goal);
    this.store.dispatch(AppActions.updateConfigs({ updates: { [GOAL_KEY]: goal } }));
  }
}
