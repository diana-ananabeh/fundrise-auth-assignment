
import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';
import type {
  AdminDashboardKpiResponse,
  CampaignFundingItem,
  RaisedPerMonthItem,
} from '../../../core/models/dashboard.models';

@Injectable({ providedIn: 'root' })
export class AdminDashboardService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/admin/dashboard`;

  getKpis(): Observable<AdminDashboardKpiResponse> {
    return this.http.get<AdminDashboardKpiResponse>(`${this.apiUrl}/kpis`, {
      context: new HttpContext().set(SKIP_ERROR_TOAST, true),
    });
  }

  getRaisedPerMonth(): Observable<RaisedPerMonthItem[]> {
    return this.http.get<RaisedPerMonthItem[]>(`${this.apiUrl}/raised-per-month`, {
      context: new HttpContext().set(SKIP_ERROR_TOAST, true),
    });
  }

  getCampaignFunding(): Observable<CampaignFundingItem[]> {
    return this.http.get<CampaignFundingItem[]>(`${this.apiUrl}/campaigns-funding`, {
      context: new HttpContext().set(SKIP_ERROR_TOAST, true),
    });
  }
}
