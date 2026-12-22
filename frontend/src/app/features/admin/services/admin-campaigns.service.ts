import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';
import type {
  CampaignListItemResponse,
  CampaignListRequest,
  CampaignResponse,
  CancelCampaignRequest,
} from '../../../core/models/campaign.models';
import type { PagedResult } from '../../../core/models/paged-result';

@Injectable({ providedIn: 'root' })
export class AdminCampaignsService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/campaigns`;

  getLiveCampaigns(page = 1, pageSize = 10): Observable<PagedResult<CampaignListItemResponse>> {
    return this.getCampaigns({ status: 'Live' }, page, pageSize);
  }

  getCampaigns(
    filters: CampaignListRequest = {},
    page = 1,
    pageSize = 10,
  ): Observable<PagedResult<CampaignListItemResponse>> {
    let params = new HttpParams();

    if (filters.status) {
      params = params.set('status', filters.status);
    }

    params = params.set('page', page).set('pageSize', pageSize);

    const search = filters.search?.trim();

    if (search) {
      params = params.set('search', search);
    }

    if (filters.categoryId != null) {
      params = params.set('categoryId', filters.categoryId);
    }

    if (filters.sort) {
      params = params.set('sort', filters.sort);
    }

    if (filters.endingSoon != null) {
      params = params.set('endingSoon', filters.endingSoon);
    }

    return this.http.get<PagedResult<CampaignListItemResponse>>(this.apiUrl, {
      params,
      context: new HttpContext().set(SKIP_ERROR_TOAST, true),
    });
  }

  cancel(id: number, reason: string): Observable<CampaignResponse> {
    const body: CancelCampaignRequest = { reason: reason.trim() };

    return this.http.post<CampaignResponse>(`${this.apiUrl}/${id}/cancel`, body, {
      context: new HttpContext().set(SKIP_ERROR_TOAST, true),
    });
  }
}
