import {
  HttpClient,
  HttpContext,
  HttpHeaders,
  HttpParams,
} from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';
import type {
  CampaignResponse,
  CreateCampaignRequest,
} from '../../../core/models/campaign.models';
import type { PagedResult } from '../../../core/models/paged-result';

/** Response body of POST /api/campaigns/upload-cover */
export interface CoverUploadResponse {
  imageUrl: string;
}

/**
 * Campaign form values keep goal as a decimal string so values beyond
 * JavaScript's safe integer range can be sent without numeric rounding.
 */
export type CampaignWriteRequest = Omit<CreateCampaignRequest, 'goal'> & {
  goal: string;
};

/**
 * Owner-facing campaign API (FE-17 / FR-08, FE-19 / FR-10).
 * Create, update, load own campaign, upload cover image, list my campaigns,
 * submit and resubmit for review.
 *
 * All calls set SKIP_ERROR_TOAST so the form can render inline errors
 * without a duplicate global toast from the HTTP interceptor.
 */
@Injectable({ providedIn: 'root' })
export class OwnerCampaignService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/campaigns`;

  private readonly skipToast = new HttpContext().set(SKIP_ERROR_TOAST, true);

  /** GET /api/campaigns/mine — my campaigns, newest first (CampaignOwner). */
  getMine(page = 1, pageSize = 10): Observable<PagedResult<CampaignResponse>> {
    const params = new HttpParams()
      .set('page', page)
      .set('pageSize', pageSize);

    return this.http.get<PagedResult<CampaignResponse>>(`${this.baseUrl}/mine`, {
      params,
      context: this.skipToast,
    });
  }

  /** POST /api/campaigns/{id}/submit — Draft -> PendingReview (needs a reward tier). */
  submit(id: number): Observable<CampaignResponse> {
    return this.http.post<CampaignResponse>(
      `${this.baseUrl}/${id}/submit`,
      null,
      { context: this.skipToast }
    );
  }

  /** POST /api/campaigns/{id}/resubmit — Rejected -> PendingReview (needs a reward tier). */
  resubmit(id: number): Observable<CampaignResponse> {
    return this.http.post<CampaignResponse>(
      `${this.baseUrl}/${id}/resubmit`,
      null,
      { context: this.skipToast }
    );
  }

  /** GET /api/campaigns/{id} — owner or Admin. */
  getById(id: number): Observable<CampaignResponse> {
    return this.http.get<CampaignResponse>(`${this.baseUrl}/${id}`, {
      context: this.skipToast,
    });
  }

  /** POST /api/campaigns — creates a Draft. */
  create(body: CampaignWriteRequest): Observable<CampaignResponse> {
    return this.http.post<CampaignResponse>(
      this.baseUrl,
      this.serializeCampaignRequest(body),
      {
        headers: new HttpHeaders({ 'Content-Type': 'application/json' }),
        context: this.skipToast,
      }
    );
  }

  /** PUT /api/campaigns/{id} — Draft or Rejected only. */
  update(id: number, body: CampaignWriteRequest): Observable<CampaignResponse> {
    return this.http.put<CampaignResponse>(
      `${this.baseUrl}/${id}`,
      this.serializeCampaignRequest(body),
      {
        headers: new HttpHeaders({ 'Content-Type': 'application/json' }),
        context: this.skipToast,
      }
    );
  }

  /**
   * Serialize the goal as a raw JSON number token. JSON.stringify(Number(goal))
   * can round 16-digit decimal values before they reach the decimal backend.
   */
  private serializeCampaignRequest(body: CampaignWriteRequest): string {
    const { goal, ...fields } = body;
    const match = /^(\d+)(?:\.(\d+))?$/.exec(goal);
    const effectiveFractionDigits = match?.[2]?.replace(/0+$/, '').length ?? 0;
    if (
      !match ||
      match[1].replace(/^0+/, '').length > 16 ||
      effectiveFractionDigits > 2
    ) {
      throw new Error(
        'Campaign goal must have at most 16 integer digits and 2 decimal places.'
      );
    }

    const normalizedGoal = `${match[1].replace(/^0+(?=\d)/, '')}${
      match[2] === undefined ? '' : `.${match[2]}`
    }`;
    const json = JSON.stringify({ ...fields, goal: null });
    return json.replace('"goal":null', `"goal":${normalizedGoal}`);
  }

  /**
   * POST /api/campaigns/upload-cover (multipart/form-data).
   * Field name must be `file` (matches IFormFile parameter on the API).
   * Returns the relative image URL to store on the campaign.
   */
  uploadCover(file: File): Observable<string> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.http
      .post<CoverUploadResponse>(`${this.baseUrl}/upload-cover`, formData, {
        context: this.skipToast,
      })
      .pipe(map((res) => res.imageUrl));
  }
}
