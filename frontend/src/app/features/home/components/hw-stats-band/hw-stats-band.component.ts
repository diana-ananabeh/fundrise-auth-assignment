import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-hw-stats-band',
  template: `
    <section class="hw-stats-band my-4">
      <div class="container">
        <div class="hw-stats-card row g-3 text-center text-white rounded-4 p-4">
          <div class="col-6 col-md-3">
            <div class="fs-2 fw-bold">1,200+</div>
            <div class="small opacity-75">Campaigns Funded</div>
          </div>
          <div class="col-6 col-md-3">
            <div class="fs-2 fw-bold">52,300+</div>
            <div class="small opacity-75">Active Backers</div>
          </div>
          <div class="col-6 col-md-3">
            <div class="fs-2 fw-bold">98%</div>
            <div class="small opacity-75">Transparent Delivery</div>
          </div>
          <div class="col-6 col-md-3">
            <div class="fs-2 fw-bold">$2.4M+</div>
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
export class HwStatsBandComponent {}
