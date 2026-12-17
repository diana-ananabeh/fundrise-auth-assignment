import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';
import type {
  CampaignResponse,
  CreateCampaignRequest,
  UpdateCampaignRequest,
} from '../../../core/models/campaign.models';

/** Response body of POST /api/campaigns/upload-cover */
export interface CoverUploadResponse {
  imageUrl: string;
}

/**
 * Owner-facing campaign API (FE-17 / FR-08).
 * Create, update, load own campaign, upload cover image.
 *
 * All calls set SKIP_ERROR_TOAST so the form can render inline errors
 * without a duplicate global toast from the HTTP interceptor.
 */
@Injectable({ providedIn: 'root' })
export class OwnerCampaignService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/campaigns`;

  private readonly skipToast = new HttpContext().set(SKIP_ERROR_TOAST, true);

  /** GET /api/campaigns/{id} — owner or Admin. */
  getById(id: number): Observable<CampaignResponse> {
    return this.http.get<CampaignResponse>(`${this.baseUrl}/${id}`, {
      context: this.skipToast,
    });
  }

  /** POST /api/campaigns — creates a Draft. */
  create(body: CreateCampaignRequest): Observable<CampaignResponse> {
    return this.http.post<CampaignResponse>(this.baseUrl, body, {
      context: this.skipToast,
    });
  }

  /** PUT /api/campaigns/{id} — Draft or Rejected only. */
  update(id: number, body: UpdateCampaignRequest): Observable<CampaignResponse> {
    return this.http.put<CampaignResponse>(`${this.baseUrl}/${id}`, body, {
      context: this.skipToast,
    });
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
