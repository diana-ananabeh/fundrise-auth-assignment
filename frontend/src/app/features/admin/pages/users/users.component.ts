import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  Subject,
  EMPTY,
  catchError,
  startWith,
  switchMap,
} from 'rxjs';
import { parseProblemDetails } from '../../../../core/errors';
import type { AdminUserResponse } from '../../../../core/models/admin.models';
import { StateMessageComponent } from '../../../../shared/ui/state-message/state-message';
import { AdminUsersService } from '../../services/admin-users.service';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [DatePipe, StateMessageComponent],
  templateUrl: './users.component.html',
  styleUrl: './users.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsersComponent {
  private readonly service = inject(AdminUsersService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reload$ = new Subject<void>();

  readonly rows = signal<AdminUserResponse[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly page = signal(1);
  readonly totalPages = signal(0);
  readonly totalCount = signal(0);
  readonly pageSize = 10;

  constructor() {
    this.reload$
      .pipe(
        startWith(undefined),
        switchMap(() => {
          this.loading.set(true);
          this.error.set(null);

          return this.service
            .getUsers('', this.page(), this.pageSize)
            .pipe(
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
        this.rows.set(result.items);
        this.page.set(result.page);
        this.totalPages.set(result.totalPages);
        this.totalCount.set(result.totalCount);
        this.loading.set(false);
      });
  }

  reload(): void {
    this.reload$.next();
  }

  private errorMessage(err: unknown): string {
    if (err instanceof HttpErrorResponse && err.status === 0) {
      return 'Unable to connect to the server. Please try again.';
    }

    return parseProblemDetails(err).detail;
  }
}