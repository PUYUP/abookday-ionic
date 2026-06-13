import { CommonModule } from "@angular/common";
import {
    Component,
    Input,
    OnInit,
    OnDestroy,
    OnChanges,
    AfterViewInit,
    ElementRef,
    ViewChild,
} from "@angular/core";
import { IonicModule } from "@ionic/angular";
import { DayStreak } from "src/app/models/session.model";
import * as ProgressBar from "progressbar.js";
import { interval, Subject, takeUntil, filter, take } from "rxjs";

@Component({
    selector: "app-streak-progress",
    templateUrl: "./streak.progress.html",
    styleUrls: ["./streak.component.scss"],
    standalone: true,
    imports: [IonicModule, CommonModule],
})
export class StreakProgressComponent
    implements OnInit, AfterViewInit, OnChanges, OnDestroy {
    @Input() streak!: DayStreak;
    @ViewChild("circleRef") circleRef!: ElementRef<HTMLDivElement>;

    private bar: any = null;
    private destroy$ = new Subject<void>();
    private built = false;
    isFailed: boolean = false;

    ngOnInit(): void { }

    ngAfterViewInit(): void {
        this.scheduleProgress();
    }

    ngOnChanges(): void {
        // Input berubah (misal streak diperbarui dari parent)
        // Reset flag agar progress di-rebuild
        this.built = false;
        this.scheduleProgress();
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
        this.bar?.destroy();
    }

    /**
     * Poll setiap 100ms sampai elemen ada di DOM, lalu build.
     * Berhenti setelah berhasil atau komponen di-destroy.
     * Max 20 percobaan (2 detik) agar tidak polling selamanya.
     */
    private scheduleProgress(): void {
        if (this.built) return;

        const MAX_ATTEMPTS = 20;
        let attempts = 0;

        interval(100)
            .pipe(
                takeUntil(this.destroy$),
                filter(() => {
                    attempts++;
                    const el = this.getElement();
                    return !!el || attempts >= MAX_ATTEMPTS;
                }),
                take(1) // ambil emit pertama yang lolos filter, lalu stop
            )
            .subscribe(() => {
                const el = this.getElement();
                if (el) this.buildProgress(el);
            });
    }

    private getElement(): HTMLElement | null {
        // Prioritaskan ViewChild, fallback ke querySelector
        return (
            this.circleRef?.nativeElement ??
            document.querySelector(`#circle-progress-${this.streak.date}`)
        );
    }

    private buildProgress(el: HTMLElement): void {
        if (this.built) return;

        // Destroy instance lama jika ada
        this.bar?.destroy();
        // Bersihkan isi elemen agar ProgressBar tidak inject dobel
        el.innerHTML = "";

        this.isFailed = !this.streak.achieved && this.isPastDate();

        this.bar = new ProgressBar.Circle(el, {
            color: this.isFailed ? "#e72121ff" : "#f49a13ff",
            strokeWidth: 6,
            trailWidth: 6,
            trailColor: this.isFailed ? "#ffb0b0ff" : "#f9cd8cff",
            easing: "easeInOut",
            duration: 800,
            text: {
                value: `${Math.round(this.streak.percentage)}`,
                style: {
                    color: "#333",
                    position: "absolute",
                    top: "50%",
                    left: "50%",
                    padding: 0,
                    margin: 0,
                    transform: "translate(-50%, -50%)",
                    fontSize: "12px",
                },
            },
        });

        this.bar.animate(Math.min(this.streak.percentage / 100, 1));
        this.built = true;
    }

    private isPastDate(): boolean {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const d = new Date(this.streak.date);
        d.setHours(0, 0, 0, 0);
        return d < today;
    }
}