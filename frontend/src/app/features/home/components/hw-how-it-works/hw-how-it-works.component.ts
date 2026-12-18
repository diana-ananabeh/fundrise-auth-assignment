import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LanguageService } from '../../../../core/i18n/language.service';

@Component({
  selector: 'app-hw-how-it-works',
  template: `
    <section class="py-5 bg-body-tertiary rounded-4 my-4">
      <div class="container text-center">
        <span class="badge rounded-pill text-bg-success bg-opacity-10 text-success px-3 py-2 mb-2">
          {{ i18n.t('heroBadge') }}
        </span>
        <h2 class="fw-bold mb-5">{{ i18n.t('howItWorks') }}</h2>
        <div class="row g-4 position-relative hw-steps-row">
          <div class="col-md-4 position-relative">
            <div class="hw-step-num mx-auto mb-3 bg-body position-relative">
              <i class="bi bi-search-heart" aria-hidden="true"></i>
            </div>
            <h5 class="fw-semibold">{{ i18n.t('step1Title') }}</h5>
            <p class="text-muted small mb-0">{{ i18n.t('step1Desc') }}</p>
          </div>
          <div class="col-md-4 position-relative">
            <div class="hw-step-num mx-auto mb-3 bg-body position-relative">
              <i class="bi bi-shield-check" aria-hidden="true"></i>
            </div>
            <h5 class="fw-semibold">{{ i18n.t('step2Title') }}</h5>
            <p class="text-muted small mb-0">{{ i18n.t('step2Desc') }}</p>
          </div>
          <div class="col-md-4 position-relative">
            <div class="hw-step-num mx-auto mb-3 bg-body position-relative">
              <i class="bi bi-graph-up-arrow" aria-hidden="true"></i>
            </div>
            <h5 class="fw-semibold">{{ i18n.t('step3Title') }}</h5>
            <p class="text-muted small mb-0">{{ i18n.t('step3Desc') }}</p>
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
export class HwHowItWorksComponent {
  protected readonly i18n = inject(LanguageService);
}
