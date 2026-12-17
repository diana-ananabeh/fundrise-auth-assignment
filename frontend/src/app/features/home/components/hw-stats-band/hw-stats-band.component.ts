import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, signal } from '@angular/core';

@Component({
  selector: 'app-hw-stats-band',
  template: `
    <section class="hw-stats-band my-4">
      <div class="container">
        <div class="hw-stats-card row g-3 text-center text-white rounded-4 p-4">
          <div class="col-6 col-md-3">
            <div class="fs-2 fw-bold">{{ campaigns().toLocaleString() }}+</div>
            <div class="small opacity-75">Campaigns Funded</div>
          </div>
          <div class="col-6 col-md-3">
            <div class="fs-2 fw-bold">{{ backers().toLocaleString() }}+</div>
            <div class="small opacity-75">Active Backers</div>
          </div>
          <div class="col-6 col-md-3">
            <div class="fs-2 fw-bold">{{ delivery() }}%</div>
            <div class="small opacity-75">Transparent Delivery</div>
          </div>
          <div class="col-6 col-md-3">
            <div class="fs-2 fw-bold">\${{ raised().toFixed(1) }}M+</div>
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
export class HwStatsBandComponent implements OnInit, OnDestroy {
  readonly campaigns = signal(0);
  readonly backers = signal(0);
  readonly delivery = signal(0);
  readonly raised = signal(0);

  private rafId: number | null = null;

  ngOnInit(): void {
    const duration = 1200;
    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);

      this.campaigns.set(Math.round(1200 * eased));
      this.backers.set(Math.round(52300 * eased));
      this.delivery.set(Math.round(98 * eased));
      this.raised.set(Number((2.4 * eased).toFixed(1)));

      if (progress < 1) {
        this.rafId = requestAnimationFrame(step);
      }
    };

    this.rafId = requestAnimationFrame(step);
  }

  ngOnDestroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
  }
}
