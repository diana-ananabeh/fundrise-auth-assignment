import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { finalize } from 'rxjs';

import { LanguageService } from '../../../../core/i18n/language.service';
import { parseProblemDetails } from '../../../../core/errors';

import type {
  AuditLogFilter,
  AuditLogResponse,
} from '../../../../core/models/admin.models';

import { PaginationComponent } from '../../../../shared/ui/pagination/pagination';
import { StateMessageComponent } from '../../../../shared/ui/state-message/state-message';

import { AuditLogsService } from '../../services/audit-logs.service';

@Component({
  selector: 'app-audit-logs',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    PaginationComponent,
    StateMessageComponent,
  ],
  templateUrl: './audit-logs.html',
  styleUrl: './audit-logs.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuditLogs implements OnInit {
  readonly i18n = inject(LanguageService);

  private readonly service = inject(AuditLogsService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly actions = [
    { value: 'UserRoleChanged', label: 'User Role Changed' },
    { value: 'UserDeactivated', label: 'User Deactivated' },
    { value: 'CampaignApproved', label: 'Campaign Approved' },
    { value: 'CampaignRejected', label: 'Campaign Rejected' },
    { value: 'CampaignCancelled', label: 'Campaign Cancelled' },
    { value: 'CategoryCreated', label: 'Category Created' },
    { value: 'CategoryUpdated', label: 'Category Updated' },
    { value: 'CategoryDeleted', label: 'Category Deleted' },
    { value: 'PledgeRefunded', label: 'Pledge Refunded' },
  ] as const;

  readonly logs = signal<AuditLogResponse[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly canRetry = signal(true);
  readonly filterError = signal('');
  readonly page = signal(1);
  readonly totalPages = signal(0);
  readonly totalCount = signal(0);
  readonly pageSize = 20;

  readonly form = this.fb.group({
    userId: this.fb.control<number | null>(null, [
      Validators.min(1),
      Validators.max(2147483647),
      Validators.pattern(/^\d+$/),
    ]),
    action: this.fb.nonNullable.control(''),
    from: this.fb.nonNullable.control(''),
    to: this.fb.nonNullable.control(''),
  });

  private readonly dateFormatter = computed(
    () =>
      new Intl.DateTimeFormat(
        this.i18n.lang() === 'ar' ? 'ar-JO' : 'en-US',
        {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          second: '2-digit',
        },
      ),
  );

  private appliedFilters: AuditLogFilter = {};

  actionLabel(action: string): string {
    const key = `audit.action.${action}`;
    const translated = this.i18n.t(key);

    return translated === key
      ? this.actions.find((item) => item.value === action)?.label ??
          action
      : translated;
  }

  entityLabel(entity: string): string {
    const key = `audit.entity.${entity}`;
    const translated = this.i18n.t(key);

    return translated === key ? entity : translated;
  }

  dateLabel(value: string): string {
    if (!value) {
      return '—';
    }

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? '—'
      : this.dateFormatter().format(date);
  }

  ngOnInit(): void {
    this.load(1);
  }

  applyFilters(): void {
    if (this.loading()) {
      return;
    }

    this.filterError.set('');
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      this.filterError.set(
        this.i18n.t('audit.validation.userId'),
      );
      return;
    }

    const { userId, action, from, to } =
      this.form.getRawValue();

    if (
      action &&
      !this.actions.some((item) => item.value === action)
    ) {
      this.filterError.set(
        this.i18n.t('audit.validation.action'),
      );
      return;
    }

    const fromDate = from ? new Date(from) : null;
    const toDate = to ? new Date(to) : null;

    if (
      (fromDate && !Number.isFinite(fromDate.getTime())) ||
      (toDate && !Number.isFinite(toDate.getTime()))
    ) {
      this.filterError.set(
        this.i18n.t('audit.validation.dates'),
      );
      return;
    }

    if (
      fromDate &&
      toDate &&
      fromDate.getTime() > toDate.getTime()
    ) {
      this.filterError.set(
        this.i18n.t('audit.validation.range'),
      );
      return;
    }

    this.form.markAsPristine();

    this.appliedFilters = {
      userId,
      action: action || null,
      from: fromDate?.toISOString() ?? null,
      to: toDate?.toISOString() ?? null,
    };

    this.load(1);
  }

  clearFilters(): void {
    if (this.loading()) {
      return;
    }

    this.form.reset({
      userId: null,
      action: '',
      from: '',
      to: '',
    });

    this.filterError.set('');
    this.form.markAsPristine();

    this.appliedFilters = {};
    this.load(1);
  }

  changePage(page: number): void {
    if (
      this.loading() ||
      !Number.isInteger(page) ||
      page < 1 ||
      page > this.totalPages() ||
      page === this.page()
    ) {
      return;
    }

    this.load(page);
  }

  retry(): void {
    if (!this.canRetry()) {
      return;
    }

    this.load(this.page());
  }

  private load(page: number): void {
    if (this.loading()) {
      return;
    }

    this.loading.set(true);
    this.error.set('');
    this.canRetry.set(true);
    this.page.set(page);
    this.form.disable();

    this.service
      .getAuditLogs({
        ...this.appliedFilters,
        page,
        pageSize: this.pageSize,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.loading.set(false);
          this.form.enable();
        }),
      )
      .subscribe({
        next: (result) => {
          this.logs.set(result.items);
          this.page.set(result.page);
          this.totalPages.set(result.totalPages);
          this.totalCount.set(result.totalCount);
        },
        error: (error: unknown) => {
          this.logs.set([]);
          this.totalPages.set(0);
          this.totalCount.set(0);

          if (
            error instanceof HttpErrorResponse &&
            error.status === 403
          ) {
            this.canRetry.set(false);
            this.error.set(
              this.i18n.t('audit.error.forbidden'),
            );
          } else if (
            error instanceof HttpErrorResponse &&
            error.status === 401
          ) {
            this.canRetry.set(false);
            this.error.set(
              this.i18n.t('audit.error.session'),
            );
          } else if (
            error instanceof HttpErrorResponse &&
            error.status === 0
          ) {
            this.error.set(
              this.i18n.t('audit.error.connection'),
            );
          } else {
            this.error.set(
              parseProblemDetails(error).detail,
            );
          }
        },
      });
  }
}