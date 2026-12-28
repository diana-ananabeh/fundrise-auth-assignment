import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { LanguageService } from '../../../core/i18n/language.service';
import type { CategoryResponse } from '../../../core/models/category.models';
import { CategoryService } from '../../../features/campaigns/services/category.service';

@Component({
  selector: 'app-public-footer',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './public-footer.component.html',
  styleUrl: './public-footer.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicFooterComponent {
  protected readonly i18n = inject(LanguageService);

  private readonly categoriesApi = inject(CategoryService);

  readonly categories = signal<CategoryResponse[]>([]);
  readonly currentYear = new Date().getFullYear();

  /** The router keeps the scroll position, so footer navigation starts at the top. */
  protected onFooterClick(event: Event): void {
    const link = (event.target as Element).closest('a');

    if (link && !link.hasAttribute('target')) {
      document.documentElement.scrollTop = 0;
    }
  }

  constructor() {
    this.categoriesApi
      .getAll()
      .pipe(
        catchError(() => of([])),
        takeUntilDestroyed(),
      )
      .subscribe((list) => {
        this.categories.set(list.slice(0, 6));
      });
  }
}