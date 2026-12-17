import { CurrencyPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { resolveApiAssetUrl } from '../../../core/models/api-helpers';
import type { CampaignListItemResponse } from '../../../core/models/campaign.models';
import { ProgressBarComponent } from '../progress-bar/progress-bar';
import { StatusBadgeComponent } from '../status-badge/status-badge';

/**
 * Reusable campaign card used on the public list, followed campaigns,
 * owner pages and the admin review queue (FE-09).
 *
 * Displays cover (or placeholder), title, category, owner, raised vs goal,
 * progress bar (capped at 100% visually), days left and status badge.
 * The whole card links to /campaigns/:id.
 *
 * Uses only core Bootstrap classes – no Hopewell/Concept template classes.
 */
@Component({
  selector: 'app-campaign-card',
  standalone: true,
  imports: [
    RouterLink,
    CurrencyPipe,
    ProgressBarComponent,
    StatusBadgeComponent,
  ],
  templateUrl: './campaign-card.html',
  styleUrl: './campaign-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CampaignCardComponent {
  /** Campaign list item from the API. */
  readonly campaign = input.required<CampaignListItemResponse>();

  /** True when the cover URL failed to load — show the placeholder instead. */
  protected readonly coverFailed = signal(false);

  /** Resolved absolute URL for the cover image, or null. */
  protected readonly coverUrl = computed(() =>
    resolveApiAssetUrl(this.campaign().coverImageUrl)
  );

  /** Days-left label based on campaign status. */
  protected readonly daysLeftLabel = computed(() => {
    const c = this.campaign();
    const days = c.daysLeft;
    const status = c.status;

    if (status === 'Draft' || status === 'PendingReview') {
      return 'Not started';
    }

    if (
      status === 'Successful' ||
      status === 'Failed' ||
      status === 'Rejected' ||
      status === 'Cancelled'
    ) {
      return 'Ended';
    }

    if (days == null) {
      return 'Ended';
    }

    if (days <= 0) {
      return 'Ending today';
    }

    if (days === 1) {
      return '1 day left';
    }

    return `${days} days left`;
  });

  constructor() {
    // Reset the broken-image flag whenever the bound campaign changes.
    effect(() => {
      this.campaign();
      this.coverFailed.set(false);
    });
  }

  protected onCoverError(): void {
    this.coverFailed.set(true);
  }
}
