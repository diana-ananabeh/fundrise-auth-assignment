import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../../core/i18n/language.service';

@Component({
  selector: 'app-hw-hero',
  imports: [RouterLink],
  templateUrl: './hw-hero.component.html',
  styleUrl: './hw-hero.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HwHeroComponent implements OnDestroy {
  protected readonly i18n = inject(LanguageService);

  /** Target live-campaigns count passed from HomeComponent. */
  readonly targetCount = input<number | null>(0);

  /** Optional section element ID to smooth-scroll to when CTA is clicked. */
  readonly scrollTargetId = input<string | null>(null);

  /** Animated count displayed in the top floating card. */
  readonly fundedCount = signal(0);

  private timerId: ReturnType<typeof setInterval> | null = null;
  private lastTarget: number | null = null;

  constructor() {
    effect(() => {
      const raw = this.targetCount();
      if (raw === null || raw === this.lastTarget) {
        return;
      }
      this.lastTarget = raw;

      if (this.timerId !== null) {
        clearInterval(this.timerId);
      }

      if (raw <= 0) {
        this.fundedCount.set(0);
        return;
      }

      const duration = 700;
      const start = performance.now();
      this.timerId = setInterval(() => {
        const progress = Math.min(1, (performance.now() - start) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        this.fundedCount.set(Math.round(raw * eased));

        if (progress >= 1 && this.timerId !== null) {
          clearInterval(this.timerId);
          this.timerId = null;
        }
      }, 30);
    });
  }

  protected scrollTo(id: string): void {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  }

  ngOnDestroy(): void {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
    }
  }
}
