import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';
import type {
  CampaignListItemResponse,
  CampaignResponse,
  CancelCampaignRequest,
} from '../../../core/models/campaign.models';
import type { PagedResult } from '../../../core/models/paged-result';

@Injectable({ providedIn: 'root' })
export class AdminCampaignsService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/campaigns`;

  getLiveCampaigns(page = 1, pageSize = 10): Observable<PagedResult<CampaignListItemResponse>> {
    const params = new HttpParams()
      .set('status', 'Live')
      .set('page', page)
      .set('pageSize', pageSize);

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
