import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
} from '@angular/core';

import { LanguageService } from '../../../core/i18n/language.service';
import type { CampaignStatus } from '../../../core/models/campaign-status';

/** Displays a localized campaign status with its existing badge color. */
@Component({
  selector: 'app-status-badge',
  standalone: true,
  templateUrl: './status-badge.html',
  styleUrl: './status-badge.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusBadgeComponent {
  private readonly i18n = inject(LanguageService);

  readonly status = input.required<CampaignStatus>();

  protected badgeClass(): string {
    switch (this.status()) {
      case 'Draft':
        return 'bg-secondary';

      case 'PendingReview':
        return 'bg-warning text-dark';

      case 'Live':
        return 'bg-success';

      case 'Rejected':
        return 'bg-danger';

      case 'Successful':
        return 'bg-info text-dark';

      case 'Failed':
        return 'bg-dark';

      case 'Cancelled':
        return 'bg-light text-dark border';

      default:
        return 'bg-secondary';
    }
  }

  protected label(): string {
    const status = this.status();
    const key = `shared.status.${status}`;
    const translated = this.i18n.t(key);

    return translated === key ? status : translated;
  }
}