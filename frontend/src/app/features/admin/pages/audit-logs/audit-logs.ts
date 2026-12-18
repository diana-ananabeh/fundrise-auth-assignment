import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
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
    DatePipe,
    ReactiveFormsModule,
    PaginationComponent,
    StateMessageComponent,
  ],
  templateUrl: './audit-logs.html',
  styleUrl: './audit-logs.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuditLogs implements OnInit {
  private readonly service = inject(AuditLogsService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly actions = [
    'UserRoleChanged',
    'UserDeactivated',
    'CampaignApproved',
    'CampaignRejected',
    'CampaignCancelled',
    'CategoryCreated',
    'CategoryUpdated',
    'CategoryDeleted',
    'PledgeRefunded',
  ] as const;

  readonly logs = signal<AuditLogResponse[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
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

  private appliedFilters: AuditLogFilter = {};

  ngOnInit(): void {
    this.load(1);
  }

  applyFilters(): void {
    if (this.loading()) return;

    this.filterError.set('');
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      this.filterError.set('Enter a valid positive integer User ID.');
      return;
    }

    const { userId, action, from, to } = this.form.getRawValue();

    if (action && !this.actions.some(value => value === action)) {
      this.filterError.set('Select a valid action.');
      return;
    }

    const fromDate = from ? new Date(from) : null;
    const toDate = to ? new Date(to) : null;

    if (
      (fromDate && !Number.isFinite(fromDate.getTime())) ||
      (toDate && !Number.isFinite(toDate.getTime()))
    ) {
      this.filterError.set('Enter valid dates.');
      return;
    }

    if (fromDate && toDate && fromDate.getTime() > toDate.getTime()) {
      this.filterError.set('From date must be earlier than or equal to To date.');
      return;
    }

    this.appliedFilters = {
      userId,
      action: action || null,
      from: fromDate?.toISOString() ?? null,
      to: toDate?.toISOString() ?? null,
    };

    this.load(1);
  }

  clearFilters(): void {
    if (this.loading()) return;

    this.form.reset({
      userId: null,
      action: '',
      from: '',
      to: '',
    });

    this.filterError.set('');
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
    this.load(this.page());
  }

  private load(page: number): void {
    if (this.loading()) return;

    this.loading.set(true);
    this.error.set('');
    this.page.set(page);
    this.form.disable();

    this.service.getAuditLogs({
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
        next: result => {
          this.logs.set(result.items);
          this.page.set(result.page);
          this.totalPages.set(result.totalPages);
          this.totalCount.set(result.totalCount);
        },
        error: (error: unknown) => {
          this.logs.set([]);
          this.totalPages.set(0);
          this.totalCount.set(0);

          if (error instanceof HttpErrorResponse && error.status === 0) {
            this.error.set('Unable to connect to the server.');
          } else {
            this.error.set(parseProblemDetails(error).detail);
          }
        },
      });
  }
}
