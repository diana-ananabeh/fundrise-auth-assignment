import { ChangeDetectionStrategy, Component, OnDestroy, effect, input, signal } from '@angular/core';

@Component({
  selector: 'app-hw-hero',
  template: `
    <section class="py-4 py-md-5">
      <div class="row align-items-center g-4">
        <div class="col-lg-6">
          <span class="badge rounded-pill text-bg-success bg-opacity-10 text-success px-3 py-2 mb-3">
            <i class="bi bi-stars me-1" aria-hidden="true"></i>
            128,400+ LIVES TOUCHED THIS YEAR
          </span>
          <h1 class="display-5 fw-bold lh-sm mb-3">
            A small pledge becomes
            <span class="hw-highlight">someone's</span>
            whole tomorrow.
          </h1>
          <p class="text-muted lead fs-6 mb-4">
            FundRise connects everyday backers directly with verified campaigns —
            education, healthcare, community projects, and emergency relief.
          </p>
          <a href="#cl-filters" class="btn btn-success rounded-pill px-4 py-2 fw-semibold">
            Explore Campaigns
            <i class="bi bi-arrow-down-short ms-1" aria-hidden="true"></i>
          </a>
        </div>

        <div class="col-lg-6">
          <div class="hw-hero-media rounded-4 overflow-hidden position-relative shadow-sm">
            <img
              src="https://images.unsplash.com/photo-1559027615-cd4628902d4a?auto=format&fit=crop&w=900&q=80"
              alt="Community fundraising impact"
              class="w-100 h-100 object-fit-cover"
            />
            <div class="hw-floating-badge bg-white text-dark rounded-3 shadow p-3 d-inline-flex align-items-center gap-3 position-absolute top-0 start-0 m-3">
              <span class="hw-badge-icon rounded-2 d-flex align-items-center justify-content-center text-white">
                <i class="bi bi-cup-hot-fill" aria-hidden="true"></i>
              </span>
              <div>
                <div class="fw-bold lh-1">{{ fundedCount().toLocaleString() }}</div>
                <small class="text-muted">Campaigns live</small>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  `,
  styles: `
    .hw-highlight {
      color: #2e7d32;
      text-decoration: underline;
      text-decoration-color: #f97316;
      text-underline-offset: 6px;
    }

    .hw-hero-media {
      height: 320px;
      background-color: #e8f5e9;
    }

    .hw-badge-icon {
      width: 38px;
      height: 38px;
      background-color: #2e7d32;
    }

    .hw-floating-badge {
      animation: hwFloat 3s ease-in-out infinite;
    }

    @keyframes hwFloat {
      0%,
      100% {
        transform: translateY(0);
      }
      50% {
        transform: translateY(-6px);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HwHeroComponent implements OnDestroy {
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
