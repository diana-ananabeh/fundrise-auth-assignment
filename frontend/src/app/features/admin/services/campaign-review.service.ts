import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { CampaignDetailsResponse, CampaignResponse } from '../../../core/models/campaign.models';
import { PagedResult } from '../../../core/models/paged-result';

@Injectable({ providedIn: 'root' })
export class CampaignReviewService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/campaigns`;

  getPendingReview(page = 1, pageSize = 10): Observable<PagedResult<CampaignResponse>> {
    const params = new HttpParams().set('page', page).set('pageSize', pageSize);
    return this.http.get<PagedResult<CampaignResponse>>(`${this.baseUrl}/pending-review`, { params });
  }

  getDetails(id: number): Observable<CampaignDetailsResponse> {
    return this.http.get<CampaignDetailsResponse>(`${this.baseUrl}/${id}/details`);
  }

  approve(id: number): Observable<CampaignResponse> {
    return this.http.post<CampaignResponse>(`${this.baseUrl}/${id}/approve`, {});
  }

  reject(id: number, reason: string): Observable<CampaignResponse> {
    return this.http.post<CampaignResponse>(`${this.baseUrl}/${id}/reject`, { reason });
  }
}
