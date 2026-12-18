import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  Subject,
  catchError,
  filter,
  map,
  merge,
  of,
  switchMap,
  take,
  tap,
  timer,
} from 'rxjs';

import { parseProblemDetails } from '../../../../core/errors';
import type { CampaignListItemResponse } from '../../../../core/models/campaign.models';
import type { CampaignSort } from '../../../../core/models/campaign-sort';
import type { CampaignStatus } from '../../../../core/models/campaign-status';
import type { CategoryResponse } from '../../../../core/models/category.models';
import { CampaignCardComponent } from '../../../../shared/ui/campaign-card/campaign-card';
import { PaginationComponent } from '../../../../shared/ui/pagination/pagination';
import { StateMessageComponent } from '../../../../shared/ui/state-message/state-message';
import { LanguageService } from '../../../../core/i18n/language.service';
import { HwCtaBannerComponent } from '../../../home/components/hw-cta-banner/hw-cta-banner.component';
import { HwFeaturedCampaignComponent } from '../../../home/components/hw-featured-campaign/hw-featured-campaign.component';
import { HwHeroComponent } from '../../../home/components/hw-hero/hw-hero.component';
import { HwHowItWorksComponent } from '../../../home/components/hw-how-it-works/hw-how-it-works.component';
import { HwStatsBandComponent } from '../../../home/components/hw-stats-band/hw-stats-band.component';
import { CampaignService } from '../../services/campaign.service';
import { CategoryService } from '../../services/category.service';

type ListState = 'loading' | 'ready' | 'empty' | 'error';

/** Allowed status filter values for the public list (FR-11). */
const PUBLIC_STATUSES: readonly CampaignStatus[] = [
  'Live',
  'Successful',
  'Failed',
];

const SORT_OPTIONS: readonly CampaignSort[] = [
  'Newest',
  'MostFunded',
  'EndingSoon',
];

const DEFAULT_PAGE_SIZE = 12;
const SEARCH_DEBOUNCE_MS = 300;

interface ListFilters {
  search: string;
  categoryId: number | null;
  status: CampaignStatus | null;
  endingSoon: boolean;
  sort: CampaignSort;
  page: number;
}

/**
 * FE-15 / FR-11 — Public Campaign List
 *
 * Visitors (no login) can browse Live, Successful and Failed campaigns with
 * server-side search, filters, sorting and pagination. Filter state lives in
 * the URL so a reload restores the same view. Search is debounced 300 ms;
 * switchMap cancels outdated requests.
 */
@Component({
  selector: 'app-campaign-list',
  standalone: true,
  imports: [
    FormsModule,
    CampaignCardComponent,
    PaginationComponent,
    StateMessageComponent,
    HwHeroComponent,
    HwFeaturedCampaignComponent,
    HwStatsBandComponent,
    HwHowItWorksComponent,
    HwCtaBannerComponent,
  ],
  templateUrl: './campaign-list.html',
  styleUrl: './campaign-list.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CampaignListPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly campaigns = inject(CampaignService);
  private readonly categoriesApi = inject(CategoryService);
  private readonly destroyRef = inject(DestroyRef);

  /** Manual retry after an error. */
  private readonly retry$ = new Subject<void>();

  /**
   * Local search box value. Each emission starts a 300 ms debounce;
   * a newer emission (or an explicit cancel) aborts the previous timer.
   */
  private readonly searchInput$ = new Subject<string>();

  /** Cancels any in-flight debounced search without writing to the URL. */
  private readonly cancelPendingSearch$ = new Subject<void>();

  readonly state = signal<ListState>('loading');
  readonly items = signal<CampaignListItemResponse[]>([]);
  readonly totalCount = signal(0);
  readonly totalPages = signal(0);

  protected readonly i18n = inject(LanguageService);

  readonly featuredCampaign = computed(() => {
    const live = this.items().filter((c) => c.status === 'Live');
    if (!live.length) return null;
    return [...live].sort((a, b) => (b.percentFunded ?? 0) - (a.percentFunded ?? 0))[0];
  });

  readonly totalBackers = computed(() =>
    this.items().reduce((sum, c) => sum + (c.backersCount ?? 0), 0),
  );

  readonly totalRaised = computed(() =>
    this.items().reduce((sum, c) => sum + (c.raisedAmount ?? 0), 0),
  );

  readonly avgFunded = computed(() => {
    const list = this.items();
    if (!list.length) return 0;
    const total = list.reduce((sum, c) => sum + (c.percentFunded ?? 0), 0);
    return Math.round(total / list.length);
  });
  readonly errorDetail = signal('');
  readonly categories = signal<CategoryResponse[]>([]);
  readonly categoriesError = signal('');

  /** Current filters derived from the URL (single source of truth). */
  readonly filters = toSignal(
    this.route.queryParamMap.pipe(
      map((params) => this.parseQueryParams(params))
    ),
    { initialValue: this.parseQueryParams(this.route.snapshot.queryParamMap) }
  );

  readonly page = computed(() => this.filters().page);
  readonly search = computed(() => this.filters().search);
  readonly categoryId = computed(() => this.filters().categoryId);
  readonly status = computed(() => this.filters().status);
  readonly endingSoon = computed(() => this.filters().endingSoon);
  readonly sort = computed(() => this.filters().sort);

  /** Bound to the search input; kept in sync with URL on load / navigation. */
  searchDraft = this.filters().search;

  readonly statusOptions = PUBLIC_STATUSES;
  readonly sortOptions = SORT_OPTIONS;

  readonly sortLabels: Record<CampaignSort, string> = {
    Newest: 'Newest',
    MostFunded: 'Most funded',
    EndingSoon: 'Ending soon',
  };

  readonly hasActiveFilters = computed(() => {
    const f = this.filters();
    return (
      f.search.trim().length > 0 ||
      f.categoryId != null ||
      f.status != null ||
      f.endingSoon ||
      f.sort !== 'Newest'
    );
  });

  constructor() {
    // Load categories once (public endpoint).
    this.categoriesApi
      .getAll()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        catchError(() => {
          this.categoriesError.set('Could not load categories.');
          return of([] as CategoryResponse[]);
        })
      )
      .subscribe((list) => this.categories.set(list));

    // Keep the search input in sync when the URL changes (back/forward, clear).
    // Always cancel a pending debounce so a stale keystroke cannot overwrite
    // filters restored from browser history.
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        this.cancelPendingSearch$.next();
        const next = this.parseQueryParams(params).search;
        if (this.searchDraft !== next) {
          this.searchDraft = next;
        }
      });

    // Debounced search → write to URL (page resets to 1).
    // switchMap cancels the previous timer when a new keystroke arrives or
    // when cancelPendingSearch$ fires (clear filters / URL restore).
    // No distinctUntilChanged: the same term must work again after clear /
    // history navigation; we compare against the URL filter instead.
    this.searchInput$
      .pipe(
        switchMap((value) =>
          merge(
            timer(SEARCH_DEBOUNCE_MS).pipe(map(() => value.trim())),
            this.cancelPendingSearch$.pipe(map(() => null as string | null))
          ).pipe(take(1))
        ),
        filter((search): search is string => search !== null),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((search) => {
        if (search === this.filters().search) {
          return;
        }
        void this.patchQuery({ search: search || null, page: 1 });
      });

    // Load campaigns whenever query params change or the user retries.
    // queryParamMap already emits the current value on subscribe — do not
    // add startWith, or the initial list is requested twice.
    // switchMap cancels any in-flight request when a newer one starts.
    merge(
      this.route.queryParamMap.pipe(map(() => undefined)),
      this.retry$.pipe(map(() => undefined))
    )
      .pipe(
        switchMap(() => {
          const f = this.parseQueryParams(this.route.snapshot.queryParamMap);
          this.state.set('loading');
          this.errorDetail.set('');

          return this.campaigns
            .list({
              search: f.search || null,
              categoryId: f.categoryId,
              status: f.status,
              endingSoon: f.endingSoon || undefined,
              sort: f.sort,
              page: f.page,
              pageSize: DEFAULT_PAGE_SIZE,
            })
            .pipe(
              tap((result) => {
                // Out-of-range page: totalPages > 0 but requested page is past
                // the end (API typically returns an empty items array). Replace
                // the URL with the last valid page; the next queryParam emission
                // loads the correct data. replaceUrl avoids polluting history.
                if (result.totalPages > 0 && f.page > result.totalPages) {
                  this.totalCount.set(result.totalCount);
                  this.totalPages.set(result.totalPages);
                  void this.patchQuery(
                    { page: result.totalPages },
                    { replaceUrl: true }
                  ).then((navigated) => {
                    // Navigation failed or was skipped (same URL) — leave loading.
                    if (navigated === false) {
                      this.items.set([]);
                      this.state.set('empty');
                    }
                  });
                  // Stay on loading until the corrected query loads (or failure above).
                  return;
                }

                this.items.set(result.items);
                this.totalCount.set(result.totalCount);
                this.totalPages.set(result.totalPages);
                this.state.set(
                  result.items.length === 0 ? 'empty' : 'ready'
                );
              }),
              catchError((err) => {
                this.items.set([]);
                this.totalCount.set(0);
                this.totalPages.set(0);
                this.errorDetail.set(parseProblemDetails(err).detail);
                this.state.set('error');
                return of(null);
              })
            );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe();
  }

  onSearchInput(value: string): void {
    this.searchDraft = value;
    this.searchInput$.next(value);
  }

  onCategoryChange(raw: string): void {
    const categoryId = raw === '' ? null : Number(raw);
    void this.patchQuery({
      categoryId:
        categoryId != null && Number.isInteger(categoryId) && categoryId > 0
          ? categoryId
          : null,
      page: 1,
    });
  }

  onStatusChange(raw: string): void {
    const status =
      raw && (PUBLIC_STATUSES as readonly string[]).includes(raw)
        ? (raw as CampaignStatus)
        : null;
    void this.patchQuery({ status, page: 1 });
  }

  onSortChange(raw: string): void {
    const sort =
      raw && (SORT_OPTIONS as readonly string[]).includes(raw)
        ? (raw as CampaignSort)
        : 'Newest';
    void this.patchQuery({ sort, page: 1 });
  }

  onEndingSoonChange(checked: boolean): void {
    void this.patchQuery({ endingSoon: checked, page: 1 });
  }

  onPageChange(page: number): void {
    if (page === this.filters().page) {
      return;
    }
    void this.patchQuery({ page });
  }

  /**
   * Clears every filter and cancels any pending debounced search so the
   * previous term cannot be written to the URL after navigation.
   */
  clearFilters(): void {
    this.searchDraft = '';
    this.cancelPendingSearch$.next();
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {},
    });
  }

  retry(): void {
    this.retry$.next();
  }

  private parseQueryParams(
    params: import('@angular/router').ParamMap
  ): ListFilters {
    const search = (params.get('search') ?? '').trim();

    const categoryRaw = params.get('categoryId');
    const categoryNum = categoryRaw != null ? Number(categoryRaw) : NaN;
    const categoryId =
      Number.isInteger(categoryNum) && categoryNum > 0 ? categoryNum : null;

    const statusRaw = params.get('status');
    const status =
      statusRaw && (PUBLIC_STATUSES as readonly string[]).includes(statusRaw)
        ? (statusRaw as CampaignStatus)
        : null;

    const endingSoon =
      params.get('endingSoon') === 'true' || params.get('endingSoon') === '1';

    const sortRaw = params.get('sort');
    const sort =
      sortRaw && (SORT_OPTIONS as readonly string[]).includes(sortRaw)
        ? (sortRaw as CampaignSort)
        : 'Newest';

    const pageRaw = params.get('page');
    const pageNum = pageRaw != null ? Number(pageRaw) : 1;
    const page =
      Number.isInteger(pageNum) && pageNum > 0 ? pageNum : 1;

    return { search, categoryId, status, endingSoon, sort, page };
  }

  /**
   * Merge partial filter changes into the current query string.
   * Omits default values so the URL stays clean.
   * Returns the Router.navigate promise so callers can react to failure.
   */
  private patchQuery(
    patch: Partial<{
      search: string | null;
      categoryId: number | null;
      status: CampaignStatus | null;
      endingSoon: boolean;
      sort: CampaignSort;
      page: number;
    }>,
    options?: { replaceUrl?: boolean }
  ): Promise<boolean> {
    const current = this.filters();
    const next: ListFilters = {
      search:
        patch.search !== undefined
          ? (patch.search ?? '').trim()
          : current.search,
      categoryId:
        patch.categoryId !== undefined ? patch.categoryId : current.categoryId,
      status: patch.status !== undefined ? patch.status : current.status,
      endingSoon:
        patch.endingSoon !== undefined ? patch.endingSoon : current.endingSoon,
      sort: patch.sort !== undefined ? patch.sort : current.sort,
      page: patch.page !== undefined ? patch.page : current.page,
    };

    const queryParams: Record<string, string | null> = {
      search: next.search || null,
      categoryId: next.categoryId != null ? String(next.categoryId) : null,
      status: next.status,
      endingSoon: next.endingSoon ? 'true' : null,
      sort: next.sort !== 'Newest' ? next.sort : null,
      page: next.page > 1 ? String(next.page) : null,
    };

    return this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: '',
      replaceUrl: options?.replaceUrl ?? false,
    });
  }
}
