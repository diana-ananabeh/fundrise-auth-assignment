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
  templateUrl:"./hw-featured-campaign.component.html",
  styleUrl:"./hw-featured-campaign.component.css",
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
