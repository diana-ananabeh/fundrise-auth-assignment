import { RouterLink } from '@angular/router';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, EMPTY, catchError, finalize, startWith, switchMap, timer } from 'rxjs';
import { parseProblemDetails } from '../../../../core/errors';
import type { CampaignListItemResponse } from '../../../../core/models/campaign.models';
import { ToastService } from '../../../../core/toast/toast.service';
import { ConfirmDialogComponent } from '../../../../shared/ui/confirm-dialog/confirm-dialog';
import { PaginationComponent } from '../../../../shared/ui/pagination/pagination';
import { StateMessageComponent } from '../../../../shared/ui/state-message/state-message';
import { StatusBadgeComponent } from '../../../../shared/ui/status-badge/status-badge';
import { AdminCampaignsService } from '../../services/admin-campaigns.service';

import { CategoryService } from '../../../campaigns/services/category.service';
import type { CategoryResponse } from '../../../../core/models/category.models';
import type { CampaignSort } from '../../../../core/models/campaign-sort';
import { ProgressBarComponent } from '../../../../shared/ui/progress-bar/progress-bar';
import { LanguageService } from '../../../../core/i18n/language.service';

type AdminCampaignStatus = 'Live' | 'Successful' | 'Failed';

@Component({
  selector: 'app-live-campaigns',
  standalone: true,
  imports: [
    CurrencyPipe,
    DatePipe,
    ConfirmDialogComponent,
    PaginationComponent,
    StateMessageComponent,
    StatusBadgeComponent,
    ProgressBarComponent,
    RouterLink,
  ],
  templateUrl: './live-campaigns.component.html',
  styleUrl: './live-campaigns.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LiveCampaignsComponent {
  private readonly service = inject(AdminCampaignsService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reload$ = new Subject<void>();
  private readonly categoryService = inject(CategoryService);
  readonly language = inject(LanguageService);

  readonly statuses: AdminCampaignStatus[] = [
    'Live',
    'Successful',
    'Failed',
  ];

  readonly status = signal<AdminCampaignStatus>('Live');
  readonly search = signal('');
  readonly categoryId = signal<number | null>(null);
  readonly sort = signal<CampaignSort>('Newest');
  readonly categories = signal<CategoryResponse[]>([]);
  readonly categoriesError = signal(false);

  private searchPending = false;

  readonly rows = signal<CampaignListItemResponse[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly cancelError = signal<string | null>(null);
  readonly busyId = signal<number | null>(null);
  readonly selected = signal<CampaignListItemResponse | null>(null);

  readonly page = signal(1);
  readonly totalPages = signal(0);
  readonly totalCount = signal(0);
  readonly pageSize = 10;

  constructor() {
    this.loadCategories();
    this.reload$
      .pipe(
        startWith(undefined),
        switchMap(() => {
          this.loading.set(true);
          this.error.set(null);

          const delay = this.searchPending ? 300 : 0;
          this.searchPending = false;

          const filters = {
            status: this.status(),
            search: this.search().trim(),
            categoryId: this.categoryId(),
            sort: this.sort(),
          };

          const page = this.page();

          const request = () =>
            this.service.getCampaigns(filters, page, this.pageSize);

          return (delay
            ? timer(delay).pipe(switchMap(request))
            : request()
          ).pipe(
            catchError((err: unknown) => {
              this.error.set(this.errorMessage(err));
              this.loading.set(false);
              return EMPTY;
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((result) => {
        this.totalPages.set(result.totalPages);
        this.totalCount.set(result.totalCount);

        const lastPage = Math.max(1, result.totalPages);

        if (this.page() > lastPage) {
          this.page.set(lastPage);
          this.reload$.next();
          return;
        }

        this.rows.set(result.items);
        this.loading.set(false);
      });
  }

  loadCategories(): void {
    this.categoriesError.set(false);

    this.categoryService.getAll()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (categories) => this.categories.set(categories),
        error: () => this.categoriesError.set(true),
      });
  }

  filtersLocked(): boolean {
    return this.busyId() !== null || this.selected() !== null;
  }

  changeStatus(status: AdminCampaignStatus): void {
    if (this.filtersLocked() || status === this.status()) return;

    this.status.set(status);
    this.refreshFilters();
  }

  changeSearch(value: string): void {
    if (this.filtersLocked() || value === this.search()) return;

    this.search.set(value);
    this.refreshFilters(true);
  }

  changeCategory(value: string): void {
    if (this.filtersLocked()) return;

    const id = value === '' ? null : Number(value);

    if (id !== null && (!Number.isInteger(id) || id <= 0)) return;
    if (id === this.categoryId()) return;

    this.categoryId.set(id);
    this.refreshFilters();
  }

  changeSort(value: string): void {
    if (this.filtersLocked()) return;

    if (value !== 'Newest' && value !== 'MostFunded' && value !== 'EndingSoon') {
      return;
    }

    if (value === this.sort()) return;

    this.sort.set(value);
    this.refreshFilters();
  }

  clearFilters(): void {
    if (this.filtersLocked()) return;

    this.search.set('');
    this.categoryId.set(null);
    this.sort.set('Newest');
    this.refreshFilters();
  }

  private refreshFilters(debounce = false): void {
    this.page.set(1);
    this.rows.set([]);
    this.totalPages.set(0);
    this.totalCount.set(0);
    this.searchPending = debounce;
    this.reload();
  }

  reload(): void {
    if (this.busyId() !== null) return;

    if (this.selected() === null) {
      this.cancelError.set(null);
    }

    this.reload$.next();
  }

  changePage(page: number): void {
    if (
      this.loading() ||
      this.busyId() !== null ||
      this.selected() !== null ||
      !Number.isInteger(page) ||
      page < 1 ||
      page > this.totalPages() ||
      page === this.page()
    ) {
      return;
    }

    this.page.set(page);
    this.reload();
  }

  openCancel(row: CampaignListItemResponse): void {
    if (
      this.loading() ||
      this.error() !== null ||
      this.busyId() !== null ||
      this.selected() !== null ||
      row.status !== 'Live' ||
      !this.rows().some((item) => item.id === row.id)
    ) {
      return;
    }

    this.cancelError.set(null);
    this.selected.set(row);
  }

  closeDialog(): void {
    if (this.busyId() !== null) return;

    this.selected.set(null);
    this.cancelError.set(null);
  }

  confirmCancel(reason: string): void {
    const row = this.selected();

    if (!row || this.busyId() !== null || this.loading()) return;

    this.cancelError.set(null);

    if (this.error() !== null) {
      this.cancelError.set(
        'Campaign status could not be verified. Close this dialog and refresh the list before retrying.',
      );
      return;
    }

    if (!this.rows().some((item) => item.id === row.id && item.status === 'Live')) {
      this.cancelError.set(
        'This campaign is no longer available in the live campaigns list. Close this dialog and refresh the list.',
      );
      return;
    }

    const trimmedReason = reason.trim();

    if (!trimmedReason) {
      this.cancelError.set('Cancellation reason is required.');
      return;
    }

    if (trimmedReason.length > 1000) {
      this.cancelError.set('Cancellation reason cannot exceed 1000 characters.');
      return;
    }

    this.busyId.set(row.id);

    this.service
      .cancel(row.id, trimmedReason)
      .pipe(
        // Leaving the page aborts the client request, but the server may
        // still complete the cancellation. Reload the list on the next visit.
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busyId.set(null)),
      )
      .subscribe({
        next: (result) => {
          if (result.status !== 'Cancelled') {
            this.cancelError.set(
              'Cancellation could not be confirmed. Check the campaign status before retrying.',
            );

            this.reload$.next();
            return;
          }

          this.removeCancelledCampaign(row.id);
          this.toast.showSuccess(
            `Campaign "${row.title}" cancelled. Refunds are processed separately in the background.`,
          );

          this.reload$.next();
        },

        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse && err.status === 502) {
            // The backend saves the Cancelled status before queueing refunds.
            // Only treat this specific response as a confirmed cancellation.
            if (err.error?.code === 'CAMPAIGN_CANCELLED_REFUND_QUEUE_FAILED') {
              this.removeCancelledCampaign(row.id);
              this.toast.showError(
                `Campaign "${row.title}" was cancelled, but refunds could not be queued. Contact engineering.`,
              );
            } else {
              this.cancelError.set(
                'Cancellation could not be confirmed. Contact engineering before retrying.',
              );
            }
          } else {
            this.cancelError.set(this.errorMessage(err));
          }

          // Reconcile the list without retrying the mutation automatically.
          // Keep the dialog open on unconfirmed cancellation failures.
          this.reload$.next();
        },
      });
  }

  private removeCancelledCampaign(campaignId: number): void {
    this.selected.set(null);
    this.cancelError.set(null);
    this.rows.update((rows) => rows.filter((item) => item.id !== campaignId));
  }

  private errorMessage(err: unknown): string {
    if (err instanceof HttpErrorResponse && err.status === 0) {
      return 'Unable to connect to the server. Check the campaign status before retrying.';
    }

    const parsed = parseProblemDetails(err);
    return parsed.fieldErrors['reason']?.[0] ?? parsed.detail;
  }
}
