import { ChangeDetectionStrategy, Component, OnDestroy, effect, inject, input, signal } from '@angular/core';
import { LanguageService } from '../../../../core/i18n/language.service';

@Component({
  selector: 'app-hw-stats-band',
  templateUrl:"./hw-stats-band.component.html" ,
  styleUrl:"./hw-stats-band.component.css",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HwStatsBandComponent implements OnDestroy {
  protected readonly i18n = inject(LanguageService);
  readonly targetCampaigns = input(0);
  readonly targetBackers = input(0);
  readonly targetAvgFunded = input(0);
  readonly targetRaised = input(0);

  readonly campaigns = signal(0);
  readonly backers = signal(0);
  readonly delivery = signal(0);
  readonly raised = signal(0);

  private timerId: ReturnType<typeof setInterval> | null = null;

  constructor() {
    effect(() => {
      const cTarget = this.targetCampaigns();
      const bTarget = this.targetBackers();
      const dTarget = this.targetAvgFunded();
      const rTarget = this.targetRaised();

      if (this.timerId !== null) {
        clearInterval(this.timerId);
      }

      const duration = 1200;
      const start = performance.now();

      this.timerId = setInterval(() => {
        const progress = Math.min(1, (performance.now() - start) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);

        this.campaigns.set(Math.round(cTarget * eased));
        this.backers.set(Math.round(bTarget * eased));
        this.delivery.set(Math.round(dTarget * eased));
        this.raised.set(Math.round(rTarget * eased));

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
