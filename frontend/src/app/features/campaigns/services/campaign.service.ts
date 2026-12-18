import {
  HttpClient,
  HttpContext,
  HttpErrorResponse,
} from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';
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
    options: { skipErrorToast?: boolean; exactMoney?: boolean } = {}
  ): Observable<CampaignDetailsResponse> {
    const url = `${this.baseUrl}/${id}/details`;
    const context = options.skipErrorToast
      ? new HttpContext().set(SKIP_ERROR_TOAST, true)
      : undefined;

    if (!options.exactMoney) {
      // Callers that render the error inline (e.g. the owner reward tiers
      // manager) opt out of the global error toast.
      return context
        ? this.http.get<CampaignDetailsResponse>(url, { context })
        : this.http.get<CampaignDetailsResponse>(url);
    }

    // exactMoney: read the raw JSON text so decimal amounts are not rounded by
    // JSON.parse. Each tier gets a minAmountExact string beside minAmount.
    return this.http
      .get(url, { context, responseType: 'text' })
      .pipe(
        map(
          (text) =>
            JSON.parse(addExactTierAmounts(text)) as CampaignDetailsResponse
        ),
        catchError((err: unknown) => throwError(() => parseTextError(err)))
      );
  }

  /**
   * Full campaign entity for owner or Admin (includes decisionReason).
   * Used on the details page when status is Rejected or Cancelled.
   */
  getById(id: number): Observable<CampaignResponse> {
    return this.http.get<CampaignResponse>(`${this.baseUrl}/${id}`);
  }
}

/**
 * Add `"minAmountExact":"<digits>"` next to every numeric `"minAmount":<digits>`
 * token. Quotes inside JSON strings are escaped, so story or title text cannot
 * produce a false match.
 */
export function addExactTierAmounts(json: string): string {
  return json.replace(
    /"minAmount"\s*:\s*(\d+(?:\.\d+)?)(?![\d.eE])/g,
    '"minAmount":$1,"minAmountExact":"$1"'
  );
}

/** A text response type delivers error bodies as strings: restore the JSON. */
function parseTextError(err: unknown): unknown {
  if (!(err instanceof HttpErrorResponse) || typeof err.error !== 'string') {
    return err;
  }

  try {
    return new HttpErrorResponse({
      error: JSON.parse(err.error),
      headers: err.headers,
      status: err.status,
      statusText: err.statusText,
      url: err.url ?? undefined,
    });
  } catch {
    return err;
  }
}
