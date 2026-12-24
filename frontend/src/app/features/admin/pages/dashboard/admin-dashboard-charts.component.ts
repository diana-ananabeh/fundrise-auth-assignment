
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

import { parseProblemDetails } from '../../../../core/errors';

import type {
  CampaignFundingItem,
  RaisedPerMonthItem,
} from '../../../../core/models/dashboard.models';

import {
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
  private readonly service = inject(AdminDashboardService);
  private readonly destroyRef = inject(DestroyRef);

  readonly monthly = signal(initialState<RaisedPerMonthItem>());
  readonly funding = signal(initialState<CampaignFundingItem>());

  // Monthly funding chart data.

  readonly monthlyData = computed<ChartData<'bar'>>(() => ({
    labels: this.monthly().data.map((item) => item.month),

    datasets: [
      {
        label: 'Amount raised (USD)',
        data: this.monthly().data.map((item) => item.amountRaised),
       backgroundColor: '#38804A',
        borderRadius: 6,
        maxBarThickness: 42,
      },
    ],
  }));

  // Campaign funding progress chart data.

  readonly fundingData = computed<ChartData<'bar'>>(() => ({
    labels: this.funding().data.map((item) => item.title),

    datasets: [
      {
        label: 'Funded (%)',
        data: this.funding().data.map((item) => item.percentFunded),
        backgroundColor: '#38804A',
        borderRadius: 6,
        maxBarThickness: 22,
      },
    ],
  }));

  // Dynamic chart height.

  readonly fundingHeight = computed(() =>
    Math.max(280, this.funding().data.length * 44 + 50),
  );

  // Monthly funding chart configuration.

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

          callback: (value) =>
            usd.format(Number(value)),
        },
      },
    },
  };

  // Campaign funding progress chart configuration.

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

            if (!item) {
              return `Funded: ${percent.format(context.parsed.x ?? 0)}%`;
            }

            return [
              `Funded: ${percent.format(context.parsed.x ?? 0)}%`,
              `Raised: ${usd.format(item.raisedAmount)}`,
              `Goal: ${usd.format(item.goal)}`,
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
            const label = this.getLabelForValue(
              Number(value),
            );

            return label.length > 22
              ? `${label.slice(0, 21)}…`
              : label;
          },
        },
      },
    },
  };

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
