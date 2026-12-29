/** FundRise.Core.DTOs.RewardTiers.RewardTierResponse (POST / PUT response) */
export interface RewardTierResponse {
  id: number;
  campaignId: number;
  title: string;
  description: string;
  minAmount: number;
  /** null means unlimited */
  limit: number | null;
}
