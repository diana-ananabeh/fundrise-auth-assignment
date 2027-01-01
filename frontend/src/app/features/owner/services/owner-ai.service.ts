import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';
import type {
  GenerateCampaignDraftRequest,
  GenerateCampaignDraftResponse,
  SuggestedRewardTier,
} from '../../../core/models/ai.models';

@Injectable({ providedIn: 'root' })
export class OwnerAiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/ai`;
  private readonly skipToast = new HttpContext().set(SKIP_ERROR_TOAST, true);

  readonly suggestedTiers = signal<readonly SuggestedRewardTier[]>([]);
  private retainedForCampaignId: number | null = null;

  generateDraft(
    request: GenerateCampaignDraftRequest,
  ): Observable<GenerateCampaignDraftResponse> {
    return this.http.post<GenerateCampaignDraftResponse>(
      `${this.baseUrl}/campaign-draft`,
      request,
      { context: this.skipToast },
    );
  }

  setSuggestedTiers(tiers: readonly SuggestedRewardTier[]): void {
    this.suggestedTiers.set([...tiers]);
  }

  removeSuggestedTierAt(index: number): void {
    this.suggestedTiers.update((list) =>
      list.filter((_, idx) => idx !== index),
    );
  }

  retainTiersForCampaign(campaignId: number): void {
    this.retainedForCampaignId = campaignId;
  }

  syncForCampaign(campaignId: number | null): void {
    if (campaignId === null || this.retainedForCampaignId !== campaignId) {
      this.suggestedTiers.set([]);
    }
    this.retainedForCampaignId = null;
  }
}
