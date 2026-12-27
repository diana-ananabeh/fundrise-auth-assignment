import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterNextRender, computed, inject, input, signal } from '@angular/core';
import { LanguageService } from '../../../../core/i18n/language.service';

@Component({
  selector: 'app-hw-stats-band',
  templateUrl:"./hw-stats-band.component.html" ,
  styleUrl:"./hw-stats-band.component.css",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HwStatsBandComponent implements OnDestroy {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly progress = signal(0);
  private observer?: IntersectionObserver;
  private frame = 0;

  constructor() {
    afterNextRender(() => {
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (reduce || typeof IntersectionObserver === 'undefined') return this.progress.set(1);
      this.observer = new IntersectionObserver((entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        this.observer?.disconnect();
        let start: number | undefined;
        const step = (now: number) => {
          start ??= now;
          const t = Math.min(1, (now - start) / 1400);
          this.progress.set(1 - Math.pow(1 - t, 3));
          if (t < 1) this.frame = requestAnimationFrame(step);
        };
        this.frame = requestAnimationFrame(step);
      });
      this.observer.observe(this.el);
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    cancelAnimationFrame(this.frame);
  }

  protected readonly i18n = inject(LanguageService);
  readonly targetCampaigns = input(0);
  readonly targetBackers = input(0);
  readonly targetAvgFunded = input(0);
  readonly targetRaised = input(0);

  protected readonly items = computed(() =>
    [
      { label: 'totalCampaigns', value: this.targetCampaigns(), prefix: '', suffix: '' },
      { label: 'totalBackers', value: this.targetBackers(), prefix: '', suffix: '' },
      { label: 'avgFunded', value: Math.round(this.targetAvgFunded()), prefix: '', suffix: '%' },
      { label: 'fundsRaised', value: Math.round(this.targetRaised()), prefix: '$', suffix: '' },
    ].map((item) => ({
      ...item,
      shown: Math.round(item.value * this.progress()).toLocaleString('en-US'),
      text: item.value.toLocaleString('en-US'),
    })),
  );
}
