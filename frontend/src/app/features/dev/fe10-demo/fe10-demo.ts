import {
  ChangeDetectionStrategy,
  Component,
  signal,
} from '@angular/core';

import { ConfirmDialogComponent } from '../../../shared/ui/confirm-dialog/confirm-dialog';
import { PaginationComponent } from '../../../shared/ui/pagination/pagination';
import { StateMessageComponent } from '../../../shared/ui/state-message/state-message';

/** Temporary FE-10 showcase. It is exposed under both application layouts. */
@Component({
  selector: 'app-fe10-demo',
  standalone: true,
  imports: [
    PaginationComponent,
    ConfirmDialogComponent,
    StateMessageComponent,
  ],
  templateUrl: './fe10-demo.html',
  styleUrl: './fe10-demo.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Fe10DemoPage {
  protected readonly currentPage = signal(1);
  protected readonly totalPages = 5;
  protected readonly dialogOpen = signal(false);
  protected readonly reasonRequired = signal(true);
  protected readonly lastDialogAction = signal('No action yet.');
  protected readonly retryCount = signal(0);

  protected onPageChange(page: number): void {
    this.currentPage.set(page);
  }

  protected onReasonRequirementChange(event: Event): void {
    const checkbox = event.target as HTMLInputElement;
    this.reasonRequired.set(checkbox.checked);
  }

  protected onConfirmed(reason: string): void {
    this.lastDialogAction.set(
      reason ? `Confirmed with reason: ${reason}` : 'Confirmed without a reason.'
    );
    this.dialogOpen.set(false);
  }

  protected onCancelled(): void {
    this.lastDialogAction.set('The action was cancelled.');
    this.dialogOpen.set(false);
  }

  protected onRetry(): void {
    this.retryCount.update((count) => count + 1);
  }
}
