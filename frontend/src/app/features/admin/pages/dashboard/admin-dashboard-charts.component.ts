import { CurrencyPipe, DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
  type WritableSignal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  type ChartData,
  type ChartOptions,
} from 'chart.js';
import { BaseChartDirective, provideCharts } from 'ng2-charts';
import { finalize, type Observable } from 'rxjs';

import { ThemeService } from '../../../../core/theme/theme.service';
import { LanguageService } from '../../../../core/i18n/language.service';
import { parseProblemDetails } from '../../../../core/errors';

import type {
  CampaignFundingItem,
  RaisedPerMonthItem,
} from '../../../../core/models/dashboard.models';

import {
  dashboardChartColors,
  dashboardTickColor,
  dashboardGridColor,
} from '../../../../shared/charts/dashboard-chart.config';

import { StateMessageComponent } from '../../../../shared/ui/state-message/state-message';
import { AdminDashboardService } from '../../services/admin-dashboard.service';

interface ChartState<T> {
  data: T[];
  loading: boolean;
  error: string | null;
}

function initialState<T>(): ChartState<T> {
  return {
    data: [],
    loading: false,
    error: null,
  };
}

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

const percent = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 2,
});

@Component({
  selector: 'app-admin-dashboard-charts',
  standalone: true,
  imports: [
    BaseChartDirective,
    CurrencyPipe,
    DecimalPipe,
    StateMessageComponent,
  ],
  providers: [
    provideCharts({
      registerables: [
        BarController,
        BarElement,
        CategoryScale,
        LinearScale,
        Tooltip,
      ],
    }),
  ],
  templateUrl: './admin-dashboard-charts.component.html',
  styleUrl: './admin-dashboard-charts.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminDashboardChartsComponent implements OnInit {
  private readonly themeService = inject(ThemeService);

  readonly chartColors = computed(() =>
    dashboardChartColors(this.themeService.theme()),
  );

  readonly i18n = inject(LanguageService);

  private readonly service = inject(AdminDashboardService);
  private readonly destroyRef = inject(DestroyRef);

  readonly monthly = signal(initialState<RaisedPerMonthItem>());
  readonly funding = signal(initialState<CampaignFundingItem>());

  private readonly arabicMonthFormatter =
    new Intl.DateTimeFormat('ar-JO', {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });

  readonly monthlyData = computed<ChartData<'bar'>>(() => ({
    labels: this.monthly().data.map(
      (item) => this.monthLabel(item.month),
    ),
    datasets: [
      {
        label: this.i18n.t('adminMetrics.dataset.raised'),
        data: this.monthly().data.map(
          (item) => item.amountRaised,
        ),
        backgroundColor: this.chartColors().primary,
        borderRadius: 6,
        maxBarThickness: 42,
      },
    ],
  }));

  readonly fundingData = computed<ChartData<'bar'>>(() => ({
    labels: this.funding().data.map((item) => item.title),
    datasets: [
      {
        label: this.i18n.t('adminMetrics.dataset.funded'),
        data: this.funding().data.map(
          (item) => item.percentFunded,
        ),
        backgroundColor: this.chartColors().primary,
        borderRadius: 6,
        maxBarThickness: 22,
      },
    ],
  }));

  readonly fundingHeight = computed(() =>
    Math.max(280, this.funding().data.length * 44 + 50),
  );

  readonly monthlyOptions: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,

    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        callbacks: {
          label: (context) =>
            usd.format(context.parsed.y ?? 0),
        },
      },
    },

    scales: {
      x: {
        grid: {
          display: false,
        },
        border: {
          display: false,
        },
        ticks: {
          color: dashboardTickColor,
          maxRotation: 45,
        },
      },
      y: {
        beginAtZero: true,
        grid: {
          color: dashboardGridColor,
        },
        border: {
          display: false,
        },
        ticks: {
          color: dashboardTickColor,
          callback: (value) => usd.format(Number(value)),
        },
      },
    },
  };

  readonly fundingOptions: ChartOptions<'bar'> = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    animation: false,

    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        callbacks: {
          label: (context) => {
            const item =
              this.funding().data[context.dataIndex];

            const funded = this.i18n.format(
              'adminMetrics.tooltip.funded',
              {
                value: percent.format(
                  context.parsed.x ?? 0,
                ),
              },
            );

            if (!item) {
              return funded;
            }

            return [
              funded,
              this.i18n.format(
                'adminMetrics.tooltip.raised',
                { value: usd.format(item.raisedAmount) },
              ),
              this.i18n.format(
                'adminMetrics.tooltip.goal',
                { value: usd.format(item.goal) },
              ),
            ];
          },
        },
      },
    },

    scales: {
      x: {
        beginAtZero: true,
        suggestedMax: 100,
        grid: {
          color: dashboardGridColor,
        },
        border: {
          display: false,
        },
        ticks: {
          color: dashboardTickColor,
          callback: (value) => `${value}%`,
        },
      },
      y: {
        grid: {
          display: false,
        },
        border: {
          display: false,
        },
        ticks: {
          color: dashboardTickColor,
          autoSkip: false,
          callback: function (value) {
            const label =
              this.getLabelForValue(Number(value));

            return label.length > 22
              ? `${label.slice(0, 21)}…`
              : label;
          },
        },
      },
    },
  };

  monthLabel(value: string): string {
    if (this.i18n.lang() !== 'ar') {
      return value;
    }

    const match = /^(\d{4})-(\d{2})$/.exec(value);

    if (!match) {
      return value;
    }

    const year = Number(match[1]);
    const month = Number(match[2]);

    if (month < 1 || month > 12) {
      return value;
    }

    const date = new Date(0);
    date.setUTCFullYear(year, month - 1, 1);
    date.setUTCHours(0, 0, 0, 0);

    return this.arabicMonthFormatter.format(date);
  }

  ngOnInit(): void {
    this.loadMonthly();
    this.loadFunding();
  }

  loadMonthly(): void {
    this.load(
      this.monthly,
      () => this.service.getRaisedPerMonth(),
    );
  }

  loadFunding(): void {
    this.load(
      this.funding,
      () => this.service.getCampaignFunding(),
    );
  }

  private load<T>(
    state: WritableSignal<ChartState<T>>,
    request: () => Observable<T[]>,
  ): void {
    if (state().loading) {
      return;
    }

    state.set({
      data: [],
      loading: true,
      error: null,
    });

    request()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() =>
          state.update((current) => ({
            ...current,
            loading: false,
          })),
        ),
      )
      .subscribe({
        next: (data) =>
          state.update((current) => ({
            ...current,
            data: data ?? [],
          })),
        error: (error: unknown) =>
          state.update((current) => ({
            ...current,
            error: parseProblemDetails(error).detail,
          })),
      });
  }
}