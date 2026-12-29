import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Observable, Subject, catchError, map, of, startWith, switchMap } from 'rxjs';
import { LanguageService } from '../../../../core/i18n/language.service';
import { CampaignCardComponent } from '../../../../shared/ui/campaign-card/campaign-card';
import { StateMessageComponent } from '../../../../shared/ui/state-message/state-message';
import { CampaignService } from '../../../campaigns/services/campaign.service';
import { CategoryService } from '../../../campaigns/services/category.service';
import { PublicStatsService } from '../../../campaigns/services/public-stats.service';
import { HwCtaBannerComponent } from '../../components/hw-cta-banner/hw-cta-banner.component';
import { HwFeaturedCampaignComponent } from '../../components/hw-featured-campaign/hw-featured-campaign.component';
import { HwHeroComponent } from '../../components/hw-hero/hw-hero.component';
import { HwHowItWorksComponent } from '../../components/hw-how-it-works/hw-how-it-works.component';
import { HwStatsBandComponent } from '../../components/hw-stats-band/hw-stats-band.component';
import { HwRevealDirective } from '../../components/hw-reveal.directive';
import { HwStoriesComponent } from '../../components/hw-stories/hw-stories.component';

type Load<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T };

/** Rows of three, plus one campaign promoted to "featured". */
const ROW_SIZE = 3;

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [
    HwRevealDirective,
    HwStoriesComponent,
    RouterLink,
    CampaignCardComponent,
    StateMessageComponent,
    HwHeroComponent,
    HwStatsBandComponent,
    HwFeaturedCampaignComponent,
    HwHowItWorksComponent,
    HwCtaBannerComponent,
  ],
  templateUrl: './home.html',
  styleUrl: './home.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  protected readonly i18n = inject(LanguageService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly campaigns = inject(CampaignService);
  private readonly categoriesApi = inject(CategoryService);
  private readonly statsApi = inject(PublicStatsService);

  protected readonly trust = [
    { icon: 'bi-shield-check', title: 'trustReview' },
    { icon: 'bi-paypal', title: 'trustPay' },
    { icon: 'bi-chat-dots', title: 'trustUpdates' },
  ];

  /** Each section loads, fails and retries on its own. */
  protected readonly stats = this.section(() => this.statsApi.getPublicStats());
  protected readonly categories = this.section(() => this.categoriesApi.getAll());
  protected readonly mostFunded = this.section(() =>
    this.campaigns.list({ status: 'Live', sort: 'MostFunded', page: 1, pageSize: ROW_SIZE + 1 }),
  );
  protected readonly endingSoon = this.section(() =>
    this.campaigns.list({
      status: 'Live',
      endingSoon: true,
      sort: 'EndingSoon',
      page: 1,
      pageSize: ROW_SIZE,
    }),
  );

  protected readonly liveCount = computed(() => {
    const s = this.stats.state();
    return s.status === 'ready' ? s.data.liveCampaigns : null;
  });
    protected categoryIcon(name: string): string {
    const key = name.trim().toLowerCase();
    if (key.includes('communit')) return 'bi-people-fill';
    if (key.includes('educat')) return 'bi-mortarboard-fill';
    if (key.includes('health') || key.includes('medic')) return 'bi-heart-pulse-fill';
    if (key.includes('environ') || key.includes('green') || key.includes('eco')) return 'bi-tree-fill';
    if (key.includes('tech') || key.includes('innov')) return 'bi-cpu-fill';
    if (key.includes('art') || key.includes('creat')) return 'bi-palette-fill';
    return 'bi-compass-fill';
  }


  private section<T>(request: () => Observable<T>) {
    const reload$ = new Subject<void>();
    const state = signal<Load<T>>({ status: 'loading' });

    reload$
      .pipe(
        startWith(undefined),
        switchMap(() => {
          state.set({ status: 'loading' });
          return request().pipe(
            map((data): Load<T> => ({ status: 'ready', data })),
            catchError(() => of<Load<T>>({ status: 'error' })),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((next) => state.set(next));

    return { state: state.asReadonly(), retry: () => reload$.next() };
  }
}
