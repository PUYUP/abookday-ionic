import { CommonModule } from "@angular/common";
import { Component, Input, OnInit } from "@angular/core";
import { IonicModule } from "@ionic/angular";
import { DayStreak } from "src/app/models/session.model";
import * as ProgressBar from 'progressbar.js';

@Component({
    selector: 'app-streak-progress',
    templateUrl: './streak.progress.html',
    styleUrls: ['./streak.component.scss'],
    standalone: true,
    imports: [
        IonicModule,
        CommonModule,
    ]
})
export class StreakProgressComponent implements OnInit {

    @Input() streak!: DayStreak;

    private bar!: any;

    ngOnInit(): void { }

    ngAfterViewInit() {
        if (this.bar) {
            this.bar.destroy();
        }
        this.buildProgress();
    }

    ngOnChanges() {
        if (this.bar) {
            this.bar.destroy();
        }
        this.buildProgress();
    }

    buildProgress() {
        const el = document.querySelector(`#circle-progress-${this.streak.date}`) as HTMLElement;
        if (!el) return;

        const isFailed = el.classList.contains('failed');

        this.bar = new ProgressBar.Circle(el, {
            color: isFailed ? '#e72121ff' : '#f49a13ff',
            strokeWidth: 6,
            trailWidth: 6,
            trailColor: isFailed ? '#f86a6aff' : '#f9cd8cff',
            easing: 'easeInOut',
            duration: 800,
            text: {
                value: `${Math.round(this.streak.percentage)}`,
                style: {
                    color: '#333',
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    padding: 0,
                    margin: 0,
                    transform: 'translate(-50%, -50%)',
                    fontSize: '12px',
                }
            },
        });

        // WAJIB: set atau animate value-nya (0.0 - 1.0)
        this.bar.animate(this.streak.percentage / 100);
    }

}