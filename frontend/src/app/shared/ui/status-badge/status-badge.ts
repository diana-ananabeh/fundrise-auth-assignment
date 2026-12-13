
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { CampaignStatus } from '../../../core/models/campaign-status';

/**
 * Displays a colored Bootstrap badge for a campaign status.
 * Each status has a distinct color as required by FE-09.
 */
@Component({
  selector: 'app-status-badge',
  standalone: true,
  templateUrl: './status-badge.html',
  styleUrl: './status-badge.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusBadgeComponent {
  /** Campaign status value from the API (string enum). */
  readonly status = input.required<CampaignStatus>();

  /** Bootstrap badge background class for the current status. */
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

  /** Human-readable label (adds spaces for compound names). */
  protected label(): string {
    const s = this.status();
    switch (s) {
      case 'PendingReview':
        return 'Pending Review';
      default:
        return s;
    }
  }
}
