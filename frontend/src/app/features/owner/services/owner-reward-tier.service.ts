import { HttpClient, HttpContext, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';
import type { RewardTierResponse } from '../../../core/models/reward-tier.models';

/**
 * Reward tier form values. minAmount stays a decimal string so values beyond
 * JavaScript's safe integer range are sent without numeric rounding.
 */
export interface RewardTierWriteRequest {
  title: string;
  description: string;
  minAmount: string;
  /** null means unlimited */
  limit: number | null;
}

/**
 * Owner-facing reward tier API (FE-18 / FR-09).
 *
 *   POST   /api/campaigns/{campaignId}/reward-tiers
 *   PUT    /api/campaigns/{campaignId}/reward-tiers/{rewardTierId}
 *   DELETE /api/campaigns/{campaignId}/reward-tiers/{rewardTierId}
 *
 * Existing tiers are NOT loaded here: GET /api/campaigns/{id}/details
 * (CampaignService.getDetails) stays the single source of tier data.
 *
 * All calls set SKIP_ERROR_TOAST so the component can show the backend
 * message inline without a duplicate global toast.
 */
@Injectable({ providedIn: 'root' })
export class OwnerRewardTierService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/campaigns`;

  private readonly skipToast = new HttpContext().set(SKIP_ERROR_TOAST, true);
  private readonly jsonHeaders = new HttpHeaders({
    'Content-Type': 'application/json',
  });

  create(
    campaignId: number,
    body: RewardTierWriteRequest
  ): Observable<RewardTierResponse> {
    return this.http.post<RewardTierResponse>(
      this.tiersUrl(campaignId),
      this.serialize(body),
      { headers: this.jsonHeaders, context: this.skipToast }
    );
  }

  update(
    campaignId: number,
    rewardTierId: number,
    body: RewardTierWriteRequest
  ): Observable<RewardTierResponse> {
    return this.http.put<RewardTierResponse>(
      `${this.tiersUrl(campaignId)}/${rewardTierId}`,
      this.serialize(body),
      { headers: this.jsonHeaders, context: this.skipToast }
    );
  }

  delete(campaignId: number, rewardTierId: number): Observable<void> {
    return this.http.delete<void>(
      `${this.tiersUrl(campaignId)}/${rewardTierId}`,
      { context: this.skipToast }
    );
  }

  private tiersUrl(campaignId: number): string {
    return `${this.baseUrl}/${campaignId}/reward-tiers`;
  }

  /**
   * Serialize minAmount as a raw JSON number token. JSON.stringify(Number(x))
   * can round 16-digit decimal values before they reach the decimal backend.
   */
  private serialize(body: RewardTierWriteRequest): string {
    const { minAmount, ...fields } = body;
    const match = /^(\d+)(?:\.(\d+))?$/.exec(minAmount.trim());
    const effectiveFractionDigits = match?.[2]?.replace(/0+$/, '').length ?? 0;

    if (
      !match ||
      match[1].replace(/^0+/, '').length > 16 ||
      effectiveFractionDigits > 2
    ) {
      throw new Error(
        'Minimum amount must have at most 16 integer digits and 2 decimal places.'
      );
    }

    const normalized = `${match[1].replace(/^0+(?=\d)/, '')}${
      match[2] === undefined ? '' : `.${match[2]}`
    }`;
    const json = JSON.stringify({ ...fields, minAmount: null });

    return json.replace('"minAmount":null', `"minAmount":${normalized}`);
  }
}
