import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';

/** Reusable Previous / Next pagination controls. */
@Component({
  selector: 'app-pagination',
  standalone: true,
  templateUrl: './pagination.html',
  styleUrl: './pagination.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaginationComponent {
  /** Current page number (one-based). */
  readonly page = input.required<number>();

  /** Number of available pages. Zero represents an empty result set. */
  readonly totalPages = input.required<number>();

  /** Emits the requested page; the parent remains responsible for loading data. */
  readonly pageChange = output<number>();

  protected readonly pageCount = computed(() =>
    Number.isFinite(this.totalPages())
      ? Math.max(0, Math.trunc(this.totalPages()))
      : 0
  );

  protected readonly currentPage = computed(() => {
    if (this.pageCount() === 0 || !Number.isFinite(this.page())) {
      return 0;
    }

    return Math.min(
      Math.max(1, Math.trunc(this.page())),
      this.pageCount()
    );
  });

  protected readonly isPreviousDisabled = computed(
    () => this.currentPage() <= 1
  );

  protected readonly isNextDisabled = computed(
    () => this.pageCount() === 0 || this.currentPage() >= this.pageCount()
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
