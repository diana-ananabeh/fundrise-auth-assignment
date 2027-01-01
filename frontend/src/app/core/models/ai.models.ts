export interface GenerateCampaignDraftRequest {
  ideaSummary: string;
  categoryName?: string | null;
  targetAmount?: number | null;
  tone?: string | null;
  availableCategories?: readonly string[] | null;
}

export interface SuggestedRewardTier {
  title: string;
  minimumPledgeAmount: number;
  description: string;
  estimatedDeliveryDays: number;
}

export interface GenerateCampaignDraftResponse {
  suggestedTitle: string;
  suggestedShortTagline: string;
  suggestedDescription: string;
  recommendedGoalAmount: number;
  suggestedRewardTiers: SuggestedRewardTier[];
  suggestedCategoryName?: string | null;
}
