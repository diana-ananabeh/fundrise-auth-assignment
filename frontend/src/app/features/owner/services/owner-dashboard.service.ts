import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';

import type {
  OwnerRaisedPerDayResponse,
  OwnerPledgesPerTierResponse,
} from '../../../core/models/dashboard.models';

@Injectable({ providedIn: 'root' })
export class OwnerDashboardService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/owner/dashboard`;

  getRaisedPerDay(): Observable<OwnerRaisedPerDayResponse[]> {
    return this.http.get<OwnerRaisedPerDayResponse[]>(
      `${this.apiUrl}/raised-per-day`,
      {
        context: new HttpContext().set(SKIP_ERROR_TOAST, true),
      }
    );
  }

  getPledgesPerTier(): Observable<OwnerPledgesPerTierResponse[]> {
    return this.http.get<OwnerPledgesPerTierResponse[]>(
      `${this.apiUrl}/pledges-per-tier`,
      {
        context: new HttpContext().set(SKIP_ERROR_TOAST, true),
      }
    );
  }
}