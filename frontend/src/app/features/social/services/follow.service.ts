import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { PagedResult } from '../../../core/models/paged-result';

export interface FollowedCampaignDto {
  campaignId: number;
  title: string;
  imageUrl?: string | null;
  status: string;
  goalAmount: number;
  raisedAmount: number;
}

@Injectable({ providedIn: 'root' })
export class FollowService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  readonly items = signal<FollowedCampaignDto[]>([]);
  readonly loading = signal<boolean>(false);

  follow(campaignId: number): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/campaigns/${campaignId}/follow`, {});
  }

  unfollow(campaignId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/campaigns/${campaignId}/follow`);
  }

  getFollowed(page = 1, pageSize = 10): Observable<PagedResult<FollowedCampaignDto>> {
    const params = new HttpParams().set('page', page).set('pageSize', pageSize);
    return this.http.get<PagedResult<FollowedCampaignDto>>(`${this.apiUrl}/me/followed-campaigns`, { params });
  }
}
