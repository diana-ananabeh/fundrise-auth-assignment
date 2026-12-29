import { CurrencyPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';

import {
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  type ChartData,
  type ChartOptions,
} from 'chart.js';

import {
  BaseChartDirective,
  provideCharts,
} from 'ng2-charts';

import { ThemeService } from '../../../../core/theme/theme.service';
import { LanguageService } from '../../../../core/i18n/language.service';

import type {
  DailyRaisedPointResponse,
  TierPledgesCountResponse,
} from '../../../../core/models/dashboard.models';

import {
  DASHBOARD_CHART_OPTIONS,
  dashboardUsd,
  dashboardChartColors,
  dashboardTickColor,
  dashboardGridColor,
} from '../../../../shared/charts/dashboard-chart.config';

import { StateMessageComponent } from '../../../../shared/ui/state-message/state-message';

@Component({
  selector: 'app-owner-dashboard-charts',
  standalone: true,
  imports: [
    BaseChartDirective,
    CurrencyPipe,
    StateMessageComponent,
  ],
  providers: [
    provideCharts({
      registerables: [
        BarController,
        BarElement,
        CategoryScale,
        LinearScale,
        LineController,
        LineElement,
        PointElement,
        Tooltip,
      ],
    }),
  ],
  templateUrl: './owner-dashboard-charts.component.html',
  styleUrl: './owner-dashboard-charts.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OwnerDashboardChartsComponent {
  private readonly themeService = inject(ThemeService);

  readonly chartColors = computed(() =>
    dashboardChartColors(this.themeService.theme()),
  );

  readonly i18n = inject(LanguageService);

  readonly dailyFunding =
    input.required<DailyRaisedPointResponse[]>();

  readonly rewardTierPledges =
    input.required<TierPledgesCountResponse[]>();

  private readonly arabicDateFormatter = new Intl.DateTimeFormat(
    'ar-JO',
    {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    },
  );

  readonly orderedDays = computed(() =>
    [...this.dailyFunding()].sort(
      (a, b) => a.date.localeCompare(b.date),
    ),
  );

  readonly dailyChartData = computed<ChartData<'line'>>(() => ({
    labels: this.orderedDays().map(
      (day) => this.dateLabel(day.date),
    ),
    datasets: [
      {
        label: this.i18n.t('ownerMetrics.raised'),
        data: this.orderedDays().map(
          (day) => day.amountRaised,
        ),
        borderColor: this.chartColors().primary,
        backgroundColor: this.chartColors().primary,
        borderWidth: 2,
        pointRadius: 2,
        pointHoverRadius: 5,
        tension: 0,
        fill: false,
      },
    ],
  }));

  readonly tierChartData = computed<ChartData<'bar'>>(() => ({
    labels: this.rewardTierPledges().map(
      (tier) => tier.title,
    ),
    datasets: [
      {
        label: this.i18n.t('ownerMetrics.pledges'),
        data: this.rewardTierPledges().map(
          (tier) => tier.pledgesCount,
        ),
        backgroundColor: this.chartColors().success,
        borderRadius: 6,
        maxBarThickness: 32,
      },
    ],
  }));

  readonly allTierCountsZero = computed(() =>
    this.rewardTierPledges().length > 0 &&
    this.rewardTierPledges().every(
      (tier) => tier.pledgesCount === 0,
    ),
  );

  readonly tierChartHeight = computed(() =>
    Math.max(
      280,
      this.rewardTierPledges().length * 44 + 50,
    ),
  );

  readonly dailyChartOptions: ChartOptions<'line'> = {
    ...DASHBOARD_CHART_OPTIONS,
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        callbacks: {
          label: (context) =>
            dashboardUsd.format(context.parsed.y ?? 0),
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
          autoSkip: true,
          maxTicksLimit: 6,
          minRotation: 0,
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
          callback: (value) =>
            dashboardUsd.format(Number(value)),
        },
      },
    },
  };

  readonly tierChartOptions: ChartOptions<'bar'> = {
    ...DASHBOARD_CHART_OPTIONS,
    indexAxis: 'y',
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        callbacks: {
          label: (context) =>
            `${this.i18n.t('ownerMetrics.pledges')}: ${
              context.parsed.x ?? 0
            }`,
        },
      },
    },
    scales: {
      x: {
        beginAtZero: true,
        suggestedMax: 1,
        grid: {
          color: dashboardGridColor,
        },
        border: {
          display: false,
        },
        ticks: {
          color: dashboardTickColor,
          precision: 0,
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
            const label = this.getLabelForValue(Number(value));

            return label.length > 22
              ? `${label.slice(0, 21)}…`
              : label;
          },
        },
      },
    },
  };

  dateLabel(value: string): string {
    if (this.i18n.lang() !== 'ar') {
      return value;
    }

    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

    if (!match) {
      return value;
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);

    const date = new Date(0);
    date.setUTCFullYear(year, month - 1, day);
    date.setUTCHours(0, 0, 0, 0);

    if (
      year === 0 ||
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      return value;
    }

    return this.arabicDateFormatter.format(date);
  }
}