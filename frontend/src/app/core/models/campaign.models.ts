import type { CampaignSort } from './campaign-sort';
import type { CampaignStatus } from './campaign-status';

/** FundRise.Core.DTOs.Campaigns.CampaignListRequest (query filters) */
export interface CampaignListRequest {
  search?: string | null;
  categoryId?: number | null;
  status?: CampaignStatus | null;
  endingSoon?: boolean;
  sort?: CampaignSort;
}

/**
 * FundRise.Core.DTOs.Campaigns.CampaignListItemResponse
 * percentFunded and daysLeft are computed on the server and serialized.
 */
export interface CampaignListItemResponse {
  id: number;
  title: string;
  summary: string;
  coverImageUrl: string | null;
  categoryId: number;
  categoryName: string;
  ownerName: string;
  goal: number;
  raisedAmount: number;
  backersCount: number;
  status: CampaignStatus;
  endDate: string | null; // ISO DateTime
  percentFunded: number;
  daysLeft: number | null;
}

/**
 * FundRise.Core.DTOs.Campaigns.CampaignDetailsTierResponse
 * placesLeft is computed on the server and serialized.
 */
export interface CampaignDetailsTierResponse {
  id: number;
  title: string;
  description: string;
  minAmount: number;
  /**
   * Exact decimal text of minAmount. Only present when the details were loaded
   * with getDetails(id, { exactMoney: true }); prefer it over minAmount, which
   * is a JavaScript number and can round large values.
   */
  minAmountExact?: string;
  limit: number | null;
  claimedCount: number;
  placesLeft: number | null;
}

/** FundRise.Core.DTOs.CampaignUpdates.CampaignUpdateDto → CampaignUpdateResponse */
export interface CampaignUpdateResponse {
  id: number;
  campaignId: number;
  title: string;
  text: string;
  imageUrl: string | null;
  createdAt: string; // ISO DateTime
}

/**
 * FundRise.Core.DTOs.Campaigns.CampaignDetailsResponse
 * ownerId and isFollowing are always returned (INT-04). isFollowing is false
 * for visitors and Admins; percentFunded and daysLeft are computed on the server.
 */
export interface CampaignDetailsResponse {
  id: number;
  title: string;
  summary: string;
  story: string;
  coverImageUrl: string | null;
  categoryId: number;
  categoryName: string;
  ownerName: string;
  ownerId: number;
  goal: number;
  raisedAmount: number;
  backersCount: number;
  status: CampaignStatus;
  endDate: string | null; // ISO DateTime
  rewardTiers: CampaignDetailsTierResponse[];
  updates: CampaignUpdateResponse[];
  isFollowing: boolean;
  percentFunded: number;
  daysLeft: number | null;
}

/** FundRise.Core.DTOs.Campaigns.CampaignResponse (owner/admin campaign entity) */
export interface CampaignResponse {
  id: number;
  title: string;
  summary: string;
  story: string;
  categoryId: number;
  goal: number;
  durationDays: number;
  coverImageUrl: string | null;
  status: CampaignStatus;
  createdAt: string; // ISO DateTime
  submittedAt: string | null;
  launchedAt: string | null;
  endDate: string | null;
  decisionReason: string | null;
  raisedAmount: number;
  backersCount: number;
  categoryName: string | null;
  /** percentFunded is computed on the server (raisedAmount / goal * 100, 1 decimal; 0 when goal is 0). */
  percentFunded: number;
}

/** FundRise.Core.DTOs.Campaigns.CreateCampaignRequest */
export interface CreateCampaignRequest {
  title: string;
  summary: string;
  story: string;
  categoryId: number;
  goal: number;
  durationDays: number;
  coverImageUrl?: string | null;
}

/** FundRise.Core.DTOs.Campaigns.UpdateCampaignRequest */
export interface UpdateCampaignRequest {
  title: string;
  summary: string;
  story: string;
  categoryId: number;
  goal: number;
  durationDays: number;
  coverImageUrl?: string | null;
}

/** FundRise.Core.DTOs.Campaigns.RejectCampaignRequest */
export interface RejectCampaignRequest {
  reason: string;
}

/** FundRise.Core.DTOs.Campaigns.CancelCampaignRequest */
export interface CancelCampaignRequest {
  reason: string;
}

/** FundRise.Core.DTOs.CampaignUpdates.CreateCampaignUpdateRequest */
export interface CreateCampaignUpdateRequest {
  title: string;
  text: string;
  imageUrl?: string | null;
}

/** FundRise.Core.DTOs.RewardTiers.RewardTierResponse */
export interface RewardTierResponse {
  id: number;
  campaignId: number;
  title: string;
  description: string;
  minAmount: number;
  limit: number | null;
}

/** FundRise.Core.DTOs.RewardTiers.CreateRewardTierRequest */
export interface CreateRewardTierRequest {
  title: string;
  description: string;
  minAmount: number;
  limit?: number | null;
}

/** FundRise.Core.DTOs.RewardTiers.UpdateRewardTierRequest */
export interface UpdateRewardTierRequest {
  title: string;
  description: string;
  minAmount: number;
  limit?: number | null;
}
