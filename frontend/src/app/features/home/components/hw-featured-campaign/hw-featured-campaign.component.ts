import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../../core/i18n/language.service';
import { resolveApiAssetUrl } from '../../../../core/models/api-helpers';
import type { CampaignListItemResponse } from '../../../../core/models/campaign.models';
import { ProgressBarComponent } from '../../../../shared/ui/progress-bar/progress-bar';

@Component({
  selector: 'app-hw-featured-campaign',
  imports: [CurrencyPipe, RouterLink, ProgressBarComponent],
  template: `
    @if (campaign(); as c) {
      <section class="my-4">
        <div class="card border-0 shadow-sm rounded-4 overflow-hidden bg-body">
          <div class="row g-0 align-items-center">
            <div class="col-md-5 hw-featured-img bg-body-secondary">
              @if (coverUrl(); as url) {
                <img [src]="url" [alt]="c.title" class="w-100 h-100 object-fit-cover" />
              } @else {
                <div class="w-100 h-100 d-flex align-items-center justify-content-center text-secondary">
                  <i class="bi bi-image fs-1" aria-hidden="true"></i>
                </div>
              }
            </div>
            <div class="col-md-7 p-4 p-lg-5">
              <span class="badge rounded-pill text-bg-success bg-opacity-10 text-success px-3 py-2 mb-2">
                <i class="bi bi-star-fill me-1" aria-hidden="true"></i>
                {{ i18n.t('featuredCampaign') }}
              </span>
              <h2 class="fw-bold mb-2">{{ c.title }}</h2>
              <p class="text-muted mb-3">{{ c.summary }}</p>

              <div class="d-flex justify-content-between small mb-1">
                <span class="fw-semibold">
                  {{ c.raisedAmount | currency:'USD':'symbol':'1.0-0' }} {{ i18n.t('raised') }}
                </span>
                <span class="text-muted">
                  {{ i18n.t('of') }} {{ c.goal | currency:'USD':'symbol':'1.0-0' }} ({{ c.percentFunded }}%)
                </span>
              </div>
              <app-progress-bar [percent]="c.percentFunded" />

              <div class="d-flex flex-wrap align-items-center justify-content-between gap-3 mt-3">
                <div class="small text-muted d-flex gap-3">
                  <span><i class="bi bi-people me-1" aria-hidden="true"></i>{{ c.backersCount }} {{ i18n.t('backers') }}</span>
                  <span><i class="bi bi-clock me-1" aria-hidden="true"></i>{{ daysLeftText() }}</span>
                </div>
                <a [routerLink]="['/campaigns', c.id]" class="btn btn-success rounded-pill px-4 fw-semibold">
                  {{ i18n.t('donateNow') }}
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    }
  `,
  styles: `
    .hw-featured-img {
      height: 280px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HwFeaturedCampaignComponent {
  protected readonly i18n = inject(LanguageService);
  readonly campaign = input<CampaignListItemResponse | null>(null);

  readonly coverUrl = computed(() => resolveApiAssetUrl(this.campaign()?.coverImageUrl));

  readonly daysLeftText = computed(() => {
    const end = this.campaign()?.endDate;
    if (!end) return this.i18n.t('live');
    const diff = Math.ceil((new Date(end).getTime() - Date.now()) / 86_400_000);
    return diff > 0 ? `${diff} ${this.i18n.t('daysLeft')}` : this.i18n.t('ended');
  });
}
