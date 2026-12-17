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
  finalize,
  of,
  startWith,
  switchMap,
  timer,
} from 'rxjs';

import { AuthService } from '../../../../core/auth/auth.service';
import { parseProblemDetails } from '../../../../core/errors';
import type { AdminUserResponse } from '../../../../core/models/admin.models';
import type { Role } from '../../../../core/models/role';
import { ToastService } from '../../../../core/toast/toast.service';

import { StateMessageComponent } from '../../../../shared/ui/state-message/state-message';
import { PaginationComponent } from '../../../../shared/ui/pagination/pagination';
import { ConfirmDialogComponent } from '../../../../shared/ui/confirm-dialog/confirm-dialog';

import { AdminUsersService } from '../../services/admin-users.service';

type UserAction =
  | {
      type: 'role';
      user: AdminUserResponse;
      role: Role;
    }
  | {
      type: 'deactivate';
      user: AdminUserResponse;
    };

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [
    DatePipe,
    StateMessageComponent,
    PaginationComponent,
    ConfirmDialogComponent,
  ],
  templateUrl: './users.component.html',
  styleUrl: './users.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsersComponent {
  private readonly service = inject(AdminUsersService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reload$ = new Subject<number>();

  // User list state
  readonly rows = signal<AdminUserResponse[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  // Search and pagination
  readonly search = signal('');

  // Request parameters may change before the corresponding rows arrive.
  private requestedPage = 1;
  readonly requestedPageSize = signal(10);

  // These values describe the most recently accepted result.
  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly totalPages = signal(0);
  readonly totalCount = signal(0);

  readonly pageSizeOptions = [10, 20, 50];

  readonly roles: Role[] = [
    'Admin',
    'CampaignOwner',
    'Backer',
  ];

  // User management actions
  readonly selected = signal<UserAction | null>(null);
  readonly busyId = signal<number | null>(null);
  readonly actionError = signal<string | null>(null);

  readonly actionLocked = computed(
    () => this.selected() !== null || this.busyId() !== null
  );

  // Pagination range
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

  // Confirmation dialog content
  readonly dialogTitle = computed(() =>
    this.selected()?.type === 'role'
      ? 'Change user role'
      : 'Deactivate account'
  );

  readonly dialogMessage = computed(() => {
    const action = this.selected();

    if (!action) {
      return '';
    }

    if (action.type === 'role') {
      const message = `Change ${action.user.fullName}'s role from ${
        this.roleLabel(action.user.role)
      } to ${this.roleLabel(action.role)}?`;

      return action.role === 'Admin'
        ? `${message} This grants full admin access.`
        : message;
    }

    return `Deactivate ${action.user.fullName}'s account? The user will no longer be able to sign in while the account is inactive. This action cannot be undone from this page.`;
  });

  readonly dialogConfirmText = computed(() =>
    this.selected()?.type === 'role'
      ? 'Change role'
      : 'Deactivate'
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
                this.requestedPage,
                this.requestedPageSize()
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
          this.requestedPage = lastPage;

          // Continue the in-flight list load even if a dialog is locked.
          // Manual reloads remain guarded, and actions cannot start while loading.
          this.reload$.next(0);

          return;
        }

        this.requestedPage = result.page;
        this.requestedPageSize.set(result.pageSize);

        this.rows.set(result.items);
        this.page.set(result.page);
        this.pageSize.set(result.pageSize);
        this.totalPages.set(result.totalPages);
        this.totalCount.set(result.totalCount);
        this.loading.set(false);
      });
  }

  // Reload users
  reload(): void {
    if (this.actionLocked()) {
      return;
    }

    this.reload$.next(0);
  }

  // Debounced search
  onSearchChange(value: string): void {
    if (this.actionLocked()) {
      return;
    }

    const previousSearch = this.search().trim();

    this.search.set(value);

    if (value.trim() === previousSearch) {
      return;
    }

    this.requestedPage = 1;
    this.reload$.next(300);
  }

  clearSearch(): void {
    this.onSearchChange('');
  }

  // Server-side pagination
  changePage(page: number): void {
    if (
      this.loading() ||
      this.error() !== null ||
      this.actionLocked() ||
      !Number.isInteger(page) ||
      page < 1 ||
      page > this.totalPages() ||
      page === this.page()
    ) {
      return;
    }

    this.requestedPage = page;
    this.reload();
  }

  changePageSize(value: string): void {
    if (this.actionLocked()) {
      return;
    }

    const pageSize = Number(value);

    if (
      !this.pageSizeOptions.includes(pageSize) ||
      pageSize === this.requestedPageSize()
    ) {
      return;
    }

    this.requestedPageSize.set(pageSize);
    this.requestedPage = 1;
    this.reload();
  }

  // Role labels
  roleLabel(role: Role): string {
    return role === 'CampaignOwner'
      ? 'Campaign Owner'
      : role;
  }

  // Current Admin account protection
  isCurrentUser(user: AdminUserResponse): boolean {
    return this.auth.session()?.id === user.id;
  }

  canManageUser(user: AdminUserResponse): boolean {
    return (
      this.auth.role() === 'Admin' &&
      this.auth.session() !== null &&
      !this.isCurrentUser(user)
    );
  }

  // Handle role dropdown selection
  onRoleSelection(
    user: AdminUserResponse,
    select: HTMLSelectElement
  ): void {
    const selectedRole = select.value;

    // Restore the existing role until the API confirms the change.
    select.value = user.role;

    this.openRoleChange(user, selectedRole);
  }

  // Open role confirmation
  openRoleChange(
    user: AdminUserResponse,
    value: string
  ): void {
    const role = this.roles.find(
      (item) => item === value
    );

    const row = this.rows().find(
      (item) => item.id === user.id
    );

    if (
      !row ||
      !role ||
      role === row.role ||
      this.loading() ||
      this.error() !== null ||
      this.actionLocked() ||
      !this.canManageUser(row)
    ) {
      return;
    }

    this.actionError.set(null);

    this.selected.set({
      type: 'role',
      user: row,
      role,
    });
  }

  // Open deactivation confirmation
  openDeactivate(user: AdminUserResponse): void {
    const row = this.rows().find(
      (item) => item.id === user.id
    );

    if (
      !row ||
      !row.isActive ||
      this.loading() ||
      this.error() !== null ||
      this.actionLocked() ||
      !this.canManageUser(row)
    ) {
      return;
    }

    this.actionError.set(null);

    this.selected.set({
      type: 'deactivate',
      user: row,
    });
  }

  // Close confirmation dialog
  closeDialog(): void {
    if (this.busyId() !== null) {
      return;
    }

    const needsRefresh = this.actionError() !== null;

    this.selected.set(null);
    this.actionError.set(null);

    if (needsRefresh) {
      this.reload();
    }
  }

  // Execute the confirmed operation
  confirmAction(): void {
    const action = this.selected();

    if (
      !action ||
      this.loading() ||
      this.busyId() !== null ||
      this.actionError() !== null
    ) {
      return;
    }

    const currentRow = this.rows().find(
      (row) => row.id === action.user.id
    );

    if (
      !currentRow ||
      !this.canManageUser(currentRow) ||
      this.error() !== null
    ) {
      this.actionError.set(
        'This operation is no longer available. Close the dialog and refresh the list.'
      );
      return;
    }

    if (
      currentRow.role !== action.user.role ||
      currentRow.isActive !== action.user.isActive
    ) {
      this.actionError.set(
        'The user has changed. Close the dialog and refresh before continuing.'
      );
      return;
    }

    if (
      (action.type === 'role' &&
        currentRow.role === action.role) ||
      (action.type === 'deactivate' &&
        !currentRow.isActive)
    ) {
      this.actionError.set(
        'This operation is no longer necessary. Refresh the user list.'
      );
      return;
    }

    this.actionError.set(null);
    this.busyId.set(currentRow.id);

    const request$ =
      action.type === 'role'
        ? this.service.assignRole(
            currentRow.id,
            action.role
          )
        : this.service.deactivateUser(currentRow.id);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busyId.set(null))
      )
      .subscribe({
        next: (updatedUser) => {
          const confirmed =
            updatedUser.id === currentRow.id &&
            (
              action.type === 'role'
                ? updatedUser.role === action.role
                : updatedUser.isActive === false
            );

          if (!confirmed) {
            this.actionError.set(
              'The requested change could not be confirmed. Close the dialog and refresh the list.'
            );
            return;
          }

          // Update the affected row immediately.
          this.rows.update((rows) =>
            rows.map((row) =>
              row.id === updatedUser.id
                ? updatedUser
                : row
            )
          );

          this.selected.set(null);
          this.actionError.set(null);

          if (action.type === 'role') {
            this.toast.showSuccess(
              `Role updated successfully for ${updatedUser.fullName}.`
            );
          } else {
            this.toast.showSuccess(
              `${updatedUser.fullName}'s account was deactivated successfully.`
            );
          }
        },

        error: (err: unknown) => {
          this.actionError.set(this.errorMessage(err));
        },
      });
  }

  // Shared backend error handling
  private errorMessage(err: unknown): string {
    if (
      err instanceof HttpErrorResponse &&
      err.status === 0
    ) {
      return 'Unable to connect to the server. Please try again.';
    }

    const parsed = parseProblemDetails(err);

    return parsed.fieldErrors['role']?.[0]
      ?? parsed.fieldErrors['Role']?.[0]
      ?? parsed.detail;
  }
}
