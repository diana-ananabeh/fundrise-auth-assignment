import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';
import { CampaignStatus } from '../../../core/models/campaign-status';
import { PagedResult } from '../../../core/models/paged-result';

export interface FollowedCampaignDto {
  campaignId: number;
  title: string;
  summary: string;
  coverImageUrl: string | null;
  status: CampaignStatus;
  goal: number;
  raisedAmount: number;
  backersCount: number;
  endDate: string | null;
  followedAt: string;
}

export interface FollowCampaignResponse {
  campaignId: number;
  followedAt: string;
}

@Injectable({ providedIn: 'root' })
export class FollowService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  follow(campaignId: number): Observable<FollowCampaignResponse> {
    return this.http.post<FollowCampaignResponse>(
      `${this.apiUrl}/campaigns/${campaignId}/follow`,
      {},
      { context: new HttpContext().set(SKIP_ERROR_TOAST, true) },
    );
  }

  unfollow(campaignId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/campaigns/${campaignId}/follow`, {
      context: new HttpContext().set(SKIP_ERROR_TOAST, true),
    });
  }

  getFollowed(page = 1, pageSize = 10): Observable<PagedResult<FollowedCampaignDto>> {
    const params = new HttpParams().set('page', page).set('pageSize', pageSize);
    return this.http.get<PagedResult<FollowedCampaignDto>>(
      `${this.apiUrl}/me/followed-campaigns`,
      { params, context: new HttpContext().set(SKIP_ERROR_TOAST, true) },
    );
  }
}
