import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { CampaignDetailsResponse, CampaignListItemResponse } from '../../../core/models/campaign.models';
import { PagedResult } from '../../../core/models/paged-result';

@Injectable({ providedIn: 'root' })
export class CampaignReviewService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/campaigns`;

  getPendingReview(): Observable<PagedResult<CampaignListItemResponse>> {
    return this.http.get<PagedResult<CampaignListItemResponse>>(`${this.baseUrl}/pending-review`);
  }

  getDetails(id: number): Observable<CampaignDetailsResponse> {
    return this.http.get<CampaignDetailsResponse>(`${this.baseUrl}/${id}/details`);
  }

  approve(id: number): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/${id}/approve`, {});
  }

  reject(id: number, reason: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/${id}/reject`, { reason });
  }
}
