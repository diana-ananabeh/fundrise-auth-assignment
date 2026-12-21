import { ChangeDetectionStrategy, Component, OnDestroy, effect, inject, input, signal } from '@angular/core';
import { LanguageService } from '../../../../core/i18n/language.service';

@Component({
  selector: 'app-hw-hero',
  templateUrl: './hw-hero.component.html',
  styleUrl: './hw-hero.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HwHeroComponent implements OnDestroy {
  protected readonly i18n = inject(LanguageService);
  readonly targetCount = input(0);
  readonly fundedCount = signal(0);
  private timerId: ReturnType<typeof setInterval> | null = null;

  constructor() {
    effect(() => {
      const target = this.targetCount();
      if (this.timerId !== null) {
        clearInterval(this.timerId);
      }
      const duration = 1200;
      const start = performance.now();
      this.timerId = setInterval(() => {
        const progress = Math.min(1, (performance.now() - start) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        this.fundedCount.set(Math.round(target * eased));
        if (progress >= 1 && this.timerId !== null) {
          clearInterval(this.timerId);
          this.timerId = null;
        }
      }, 30);
    });
  }

  ngOnDestroy(): void {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
    }
  }
}
