import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-hw-how-it-works',
  template: `
    <section class="py-5 bg-white">
      <div class="container text-center">
        <span class="badge rounded-pill text-bg-success bg-opacity-10 text-success px-3 py-2 mb-2">
          SIMPLE PROCESS
        </span>
        <h2 class="fw-bold mb-5">How FundRise works</h2>
        <div class="row g-4 position-relative hw-steps-row">
          <div class="col-md-4 position-relative">
            <div class="hw-step-num mx-auto mb-3 bg-white position-relative">1</div>
            <h5 class="fw-semibold">Choose a Campaign</h5>
            <p class="text-muted small mb-0">
              Browse verified campaigns and pick a cause that speaks to you.
            </p>
          </div>
          <div class="col-md-4 position-relative">
            <div class="hw-step-num mx-auto mb-3 bg-white position-relative">2</div>
            <h5 class="fw-semibold">Back Securely</h5>
            <p class="text-muted small mb-0">
              Pledge in seconds through our secure PayPal checkout.
            </p>
          </div>
          <div class="col-md-4 position-relative">
            <div class="hw-step-num mx-auto mb-3 bg-white position-relative">3</div>
            <h5 class="fw-semibold">Track Your Impact</h5>
            <p class="text-muted small mb-0">
              Follow campaign updates and real-time progress until the goal is met.
            </p>
          </div>
        </div>
      </div>
    </section>
  `,
  styles: `
    .hw-step-num {
      width: 48px;
      height: 48px;
      border-radius: 50%;
      border: 2px solid #2e7d32;
      color: #2e7d32;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1;
    }

    @media (min-width: 768px) {
      .hw-steps-row::before {
        content: '';
        position: absolute;
        top: 24px;
        left: 16%;
        right: 16%;
        border-top: 2px dashed rgba(46, 125, 50, 0.25);
        z-index: 0;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HwHowItWorksComponent {}
