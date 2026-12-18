import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';
import type {
  CampaignDetailsResponse,
  CampaignListItemResponse,
  CampaignListRequest,
  CampaignResponse,
} from '../../../core/models/campaign.models';
import { buildHttpParams } from '../../../core/models/api-helpers';
import type { PagedResult } from '../../../core/models/paged-result';

/**
 * Campaign API client (FE-16 and shared list endpoints).
 * Details: GET /api/campaigns/{id}/details
 * Owner/Admin entity (for decisionReason): GET /api/campaigns/{id}
 */
@Injectable({ providedIn: 'root' })
export class CampaignService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/campaigns`;

  /** Public list with server-side filters/pagination (FE-15). */
  list(
    filters: CampaignListRequest & { page?: number; pageSize?: number } = {}
  ): Observable<PagedResult<CampaignListItemResponse>> {
    const params = buildHttpParams({
      search: filters.search,
      categoryId: filters.categoryId,
      status: filters.status,
      endingSoon: filters.endingSoon,
      sort: filters.sort,
      page: filters.page,
      pageSize: filters.pageSize,
    });
    return this.http.get<PagedResult<CampaignListItemResponse>>(this.baseUrl, {
      params,
    });
  }

  /**
   * Campaign details page payload (FR-12 / FE-16).
   * AllowAnonymous on the API: visitors see public campaigns; owner/Admin
   * see private ones when authenticated. 401 / 403 / 404 as documented.
   */
  getDetails(
    id: number,
    options: { skipErrorToast?: boolean } = {}
  ): Observable<CampaignDetailsResponse> {
    const url = `${this.baseUrl}/${id}/details`;

    // Callers that render the error inline (e.g. the owner reward tiers
    // manager) opt out of the global error toast.
    return options.skipErrorToast
      ? this.http.get<CampaignDetailsResponse>(url, {
          context: new HttpContext().set(SKIP_ERROR_TOAST, true),
        })
      : this.http.get<CampaignDetailsResponse>(url);
  }

  /**
   * Full campaign entity for owner or Admin (includes decisionReason).
   * Used on the details page when status is Rejected or Cancelled.
   */
  getById(id: number): Observable<CampaignResponse> {
    return this.http.get<CampaignResponse>(`${this.baseUrl}/${id}`);
  }
}
