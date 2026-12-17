import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  CampaignUpdateResponse,
  CreateCampaignUpdateRequest,
} from '../../../core/models/campaign.models';
import { PagedResult } from '../../../core/models/paged-result';

@Injectable({ providedIn: 'root' })
export class CampaignUpdatesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/campaigns`;

  getUpdates(
    campaignId: number,
    page = 1,
    pageSize = 10
  ): Observable<PagedResult<CampaignUpdateResponse>> {
    const params = new HttpParams().set('page', page).set('pageSize', pageSize);
    return this.http.get<PagedResult<CampaignUpdateResponse>>(
      `${this.baseUrl}/${campaignId}/updates`,
      { params }
    );
  }

  createUpdate(
    campaignId: number,
    body: CreateCampaignUpdateRequest
  ): Observable<CampaignUpdateResponse> {
    return this.http.post<CampaignUpdateResponse>(
      `${this.baseUrl}/${campaignId}/updates`,
      body
    );
  }
}
