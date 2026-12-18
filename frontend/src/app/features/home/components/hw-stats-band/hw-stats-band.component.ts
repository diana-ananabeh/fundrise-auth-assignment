import { ChangeDetectionStrategy, Component, OnDestroy, effect, input, signal } from '@angular/core';

@Component({
  selector: 'app-hw-stats-band',
  template: `
    <section class="hw-stats-band my-4">
      <div class="container">
        <div class="hw-stats-card row g-3 text-center text-white rounded-4 p-4">
          <div class="col-6 col-md-3">
            <div class="fs-2 fw-bold">{{ campaigns().toLocaleString() }}</div>
            <div class="small opacity-75">Total Campaigns</div>
          </div>
          <div class="col-6 col-md-3">
            <div class="fs-2 fw-bold">{{ backers().toLocaleString() }}</div>
            <div class="small opacity-75">Total Backers</div>
          </div>
          <div class="col-6 col-md-3">
            <div class="fs-2 fw-bold">{{ delivery() }}%</div>
            <div class="small opacity-75">Avg. Funded</div>
          </div>
          <div class="col-6 col-md-3">
            <div class="fs-2 fw-bold">\${{ raised().toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 }) }}</div>
            <div class="small opacity-75">Funds Raised</div>
          </div>
        </div>
      </div>
    </section>
  `,
  styles: `
    .hw-stats-card {
      background: linear-gradient(135deg, #2e7d32 0%, #1b5e20 100%);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HwStatsBandComponent implements OnDestroy {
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
