import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';

import { LanguageService } from '../../../core/i18n/language.service';

/** Reusable localized Previous / Next pagination controls. */
@Component({
  selector: 'app-pagination',
  standalone: true,
  templateUrl: './pagination.html',
  styleUrl: './pagination.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaginationComponent {
  protected readonly i18n = inject(LanguageService);

  /** Current page number (1-based). */
  readonly page = input.required<number>();

  /** Total number of available pages. */
  readonly totalPages = input.required<number>();

  /** Disables controls while an operation is in progress. */
  readonly disabled = input(false);

  /** Emits the requested page number. */
  readonly pageChange = output<number>();

  protected readonly pageCount = computed(() =>
    Number.isFinite(this.totalPages())
      ? Math.max(0, Math.trunc(this.totalPages()))
      : 0,
  );

  protected readonly currentPage = computed(() => {
    if (
      this.pageCount() === 0 ||
      !Number.isFinite(this.page())
    ) {
      return 0;
    }

    return Math.min(
      Math.max(1, Math.trunc(this.page())),
      this.pageCount(),
    );
  });

  protected readonly isPreviousDisabled = computed(
    () => this.disabled() || this.currentPage() <= 1,
  );

  protected readonly isNextDisabled = computed(
    () =>
      this.disabled() ||
      this.pageCount() === 0 ||
      this.currentPage() >= this.pageCount(),
  );

  protected goToPrevious(): void {
    if (!this.isPreviousDisabled()) {
      this.pageChange.emit(this.currentPage() - 1);
    }
  }

  protected goToNext(): void {
    if (!this.isNextDisabled()) {
      this.pageChange.emit(this.currentPage() + 1);
    }
  }
}