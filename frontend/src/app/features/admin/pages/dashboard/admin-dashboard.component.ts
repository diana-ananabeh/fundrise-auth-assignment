import { CurrencyPipe, DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import { LanguageService } from '../../../../core/i18n/language.service';
import { parseProblemDetails } from '../../../../core/errors';
import type { AdminDashboardKpiResponse } from '../../../../core/models/dashboard.models';

import { StateMessageComponent } from '../../../../shared/ui/state-message/state-message';
import { AdminDashboardService } from '../../services/admin-dashboard.service';
import { AdminDashboardChartsComponent } from './admin-dashboard-charts.component';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [
    CurrencyPipe,
    DecimalPipe,
    StateMessageComponent,
    AdminDashboardChartsComponent,
  ],
  templateUrl: './admin-dashboard.component.html',
  styleUrl: './admin-dashboard.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminDashboardComponent implements OnInit {
  readonly i18n = inject(LanguageService);

  private readonly dashboardService = inject(AdminDashboardService);
  private readonly destroyRef = inject(DestroyRef);

  readonly kpis = signal<AdminDashboardKpiResponse | null>(null);
  readonly kpisLoading = signal(false);
  readonly kpisError = signal<string | null>(null);

  ngOnInit(): void {
    this.loadKpis();
  }

  loadKpis(): void {
    if (this.kpisLoading()) {
      return;
    }

    this.kpisLoading.set(true);
    this.kpisError.set(null);
    this.kpis.set(null);

    this.dashboardService
      .getKpis()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.kpisLoading.set(false)),
      )
      .subscribe({
        next: (response) => {
          this.kpis.set(response);
        },
        error: (error: unknown) => {
          this.kpisError.set(
            parseProblemDetails(error).detail,
          );
        },
      });
  }
}