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
import { FormsModule } from '@angular/forms';
import {
  Subject,
  EMPTY,
  catchError,
  finalize,
  startWith,
  switchMap,
} from 'rxjs';

import { LanguageService } from '../../../../core/i18n/language.service';
import { parseProblemDetails } from '../../../../core/errors';
import type { CategoryResponse } from '../../../../core/models/category.models';
import { ToastService } from '../../../../core/toast/toast.service';

import { ConfirmDialogComponent } from '../../../../shared/ui/confirm-dialog/confirm-dialog';
import { StateMessageComponent } from '../../../../shared/ui/state-message/state-message';

import { CategoriesService } from '../../services/categories.service';

@Component({
  selector: 'app-categories',
  standalone: true,
  imports: [
    FormsModule,
    ConfirmDialogComponent,
    StateMessageComponent,
  ],
  templateUrl: './categories.component.html',
  styleUrl: './categories.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoriesComponent {
  readonly i18n = inject(LanguageService);

  private readonly service = inject(CategoriesService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reload$ = new Subject<void>();

  readonly categories = signal<CategoryResponse[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly newName = signal('');
  readonly creating = signal(false);
  readonly createError = signal<string | null>(null);

  readonly editingId = signal<number | null>(null);
  readonly editName = signal('');
  readonly saving = signal(false);
  readonly editError = signal<string | null>(null);

  readonly deleteTarget = signal<CategoryResponse | null>(null);
  readonly deleting = signal(false);
  readonly deleteError = signal<string | null>(null);

  readonly isBusy = computed(
    () =>
      this.loading() ||
      this.creating() ||
      this.saving() ||
      this.deleting(),
  );

  readonly deleteMessage = computed(() =>
    this.i18n.format('categories.deleteMessage', {
      name: this.deleteTarget()?.name ?? '',
    }),
  );

  constructor() {
    this.reload$
      .pipe(
        startWith(undefined),
        switchMap(() => {
          this.loading.set(true);
          this.error.set(null);

          return this.service.getAll().pipe(
            catchError((err: unknown) => {
              this.error.set(this.errorMessage(err));
              this.loading.set(false);
              return EMPTY;
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((list) => {
        this.categories.set(list);
        this.loading.set(false);
      });
  }

  reload(): void {
    if (this.isBusy()) {
      return;
    }

    this.reload$.next();
  }

  onCreate(): void {
    const name = this.newName().trim();

    if (
      !name ||
      this.isBusy() ||
      this.editingId() !== null ||
      this.deleteTarget() !== null
    ) {
      return;
    }

    this.creating.set(true);
    this.createError.set(null);

    this.service
      .create({ name })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.creating.set(false)),
      )
      .subscribe({
        next: (created) => {
          this.categories.update((list) =>
            [...list, created].sort(
              (a, b) => a.name.localeCompare(b.name),
            ),
          );

          this.newName.set('');

          this.toast.showSuccess(
            this.i18n.format('categories.created', {
              name: created.name,
            }),
          );
        },
        error: (err: unknown) => {
          this.createError.set(this.errorMessage(err));
        },
      });
  }

  startEdit(category: CategoryResponse): void {
    if (
      this.isBusy() ||
      this.editingId() !== null ||
      this.deleteTarget() !== null
    ) {
      return;
    }

    this.editingId.set(category.id);
    this.editName.set(category.name);
    this.editError.set(null);
  }

  cancelEdit(): void {
    if (this.saving()) {
      return;
    }

    this.resetEditState();
  }

  onSave(): void {
    const id = this.editingId();
    const name = this.editName().trim();

    if (id === null || !name || this.isBusy()) {
      return;
    }

    this.saving.set(true);
    this.editError.set(null);

    this.service
      .update(id, { name })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (updated) => {
          this.categories.update((list) =>
            list
              .map((category) =>
                category.id === updated.id
                  ? updated
                  : category,
              )
              .sort((a, b) => a.name.localeCompare(b.name)),
          );

          this.resetEditState();

          this.toast.showSuccess(
            this.i18n.format('categories.renamed', {
              name: updated.name,
            }),
          );
        },
        error: (err: unknown) => {
          this.editError.set(this.errorMessage(err));
        },
      });
  }

  openDelete(category: CategoryResponse): void {
    if (
      this.isBusy() ||
      this.editingId() !== null ||
      this.deleteTarget() !== null
    ) {
      return;
    }

    this.deleteTarget.set(category);
    this.deleteError.set(null);
  }

  closeDelete(): void {
    if (this.deleting()) {
      return;
    }

    this.deleteTarget.set(null);
    this.deleteError.set(null);
  }

  confirmDelete(): void {
    const target = this.deleteTarget();

    if (!target || this.isBusy()) {
      return;
    }

    this.deleting.set(true);
    this.deleteError.set(null);

    this.service
      .delete(target.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.deleting.set(false)),
      )
      .subscribe({
        next: () => {
          this.categories.update((list) =>
            list.filter(
              (category) => category.id !== target.id,
            ),
          );

          this.deleteTarget.set(null);

          this.toast.showSuccess(
            this.i18n.format('categories.deleted', {
              name: target.name,
            }),
          );
        },
        error: (err: unknown) => {
          this.deleteError.set(this.errorMessage(err));
        },
      });
  }

  private resetEditState(): void {
    this.editingId.set(null);
    this.editName.set('');
    this.editError.set(null);
  }

  private errorMessage(err: unknown): string {
    if (
      err instanceof HttpErrorResponse &&
      err.status === 0
    ) {
      return this.i18n.t('categories.connectionError');
    }

    const parsed = parseProblemDetails(err);

    return parsed.fieldErrors['name']?.[0] ?? parsed.detail;
  }
}