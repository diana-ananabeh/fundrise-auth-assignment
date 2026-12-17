import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  Subject,
  EMPTY,
  catchError,
  of,
  startWith,
  switchMap,
  timer,
} from 'rxjs';
import { parseProblemDetails } from '../../../../core/errors';
import type { AdminUserResponse } from '../../../../core/models/admin.models';
import { StateMessageComponent } from '../../../../shared/ui/state-message/state-message';
import { PaginationComponent } from '../../../../shared/ui/pagination/pagination';
import { AdminUsersService } from '../../services/admin-users.service';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [
    DatePipe,
    StateMessageComponent,
    PaginationComponent,
  ],
  templateUrl: './users.component.html',
  styleUrl: './users.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsersComponent {
  private readonly service = inject(AdminUsersService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reload$ = new Subject<number>();

  readonly rows = signal<AdminUserResponse[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly search = signal('');
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly totalPages = signal(0);
  readonly totalCount = signal(0);

  readonly pageSizeOptions = [10, 20, 50];

  readonly firstItem = computed(() =>
    this.rows().length === 0
      ? 0
      : (this.page() - 1) * this.pageSize() + 1
  );

  readonly lastItem = computed(() =>
    this.rows().length === 0
      ? 0
      : this.firstItem() + this.rows().length - 1
  );

  constructor() {
    this.reload$
      .pipe(
        startWith(0),
        switchMap((delay) => {
          this.loading.set(true);
          this.error.set(null);

          const wait$ = delay > 0
            ? timer(delay)
            : of(0);

          return wait$.pipe(
            switchMap(() =>
              this.service.getUsers(
                this.search().trim(),
                this.page(),
                this.pageSize()
              )
            ),
            catchError((err: unknown) => {
              this.error.set(this.errorMessage(err));
              this.loading.set(false);
              return EMPTY;
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((result) => {
        const lastPage = Math.max(1, result.totalPages);

        if (result.page > lastPage) {
          this.page.set(lastPage);
          this.reload();
          return;
        }

        this.rows.set(result.items);
        this.page.set(result.page);
        this.pageSize.set(result.pageSize);
        this.totalPages.set(result.totalPages);
        this.totalCount.set(result.totalCount);
        this.loading.set(false);
      });
  }

  reload(): void {
    this.reload$.next(0);
  }

  onSearchChange(value: string): void {
    const previousSearch = this.search().trim();

    this.search.set(value);

    if (value.trim() === previousSearch) {
      return;
    }

    this.page.set(1);
    this.reload$.next(300);
  }

  clearSearch(): void {
    this.onSearchChange('');
  }

  changePage(page: number): void {
    if (
      this.loading() ||
      this.error() !== null ||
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

  changePageSize(value: string): void {
    const pageSize = Number(value);

    if (
      !this.pageSizeOptions.includes(pageSize) ||
      pageSize === this.pageSize()
    ) {
      return;
    }

    this.pageSize.set(pageSize);
    this.page.set(1);
    this.reload();
  }

  private errorMessage(err: unknown): string {
    if (err instanceof HttpErrorResponse && err.status === 0) {
      return 'Unable to connect to the server. Please try again.';
    }

    return parseProblemDetails(err).detail;
  }
}