import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../../core/i18n/language.service';

@Component({
  selector: 'app-hw-cta-banner',
  imports: [RouterLink],
  template: `
    <section class="py-5">
      <div class="container">
        <div class="hw-cta-card text-center text-white rounded-4 p-5">
          <i class="bi bi-heart-fill fs-2 mb-3 d-block" aria-hidden="true"></i>
          <h2 class="fw-bold mb-2">{{ i18n.t('ctaTitle') }}</h2>
          <p class="opacity-75 mb-4">{{ i18n.t('ctaSubtitle') }}</p>
          <a routerLink="/campaigns" class="btn btn-light rounded-pill px-4 py-2 fw-semibold text-success">
            <i class="bi bi-heart-fill me-1" aria-hidden="true"></i>
            {{ i18n.t('exploreCampaigns') }}
          </a>
        </div>
      </div>
    </section>
  `,
  styles: `
    .hw-cta-card {
      background: linear-gradient(135deg, #2e7d32 0%, #1b5e20 100%);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HwCtaBannerComponent {
  protected readonly i18n = inject(LanguageService);
}
