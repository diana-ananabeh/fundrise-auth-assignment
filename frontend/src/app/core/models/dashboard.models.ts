/** FundRise.Core.DTOs.Dashboard.AdminDashboardKpiResponse */
export interface AdminDashboardKpiResponse {
  liveCampaigns: number;
  raisedThisMonth: number;
  successRate: number;
  backersThisMonth: number;
}

/**
 * FundRise.Core.DTOs.Dashboard.MonthlyRaisedResponse
 * (RaisedPerMonthItem in FE-08 naming)
 */
export interface RaisedPerMonthItem {
  month: string;
  amountRaised: number;
}

/**
 * FundRise.Core.DTOs.Dashboard.CampaignFundingResponse
 * (CampaignFundingItem in FE-08 naming)
 */
export interface CampaignFundingItem {
  campaignId: number;
  title: string;
  goal: number;
  raisedAmount: number;
  percentFunded: number;
  endDate: string; // ISO DateTime
}

/** FundRise.Core.DTOs.OwnerDashboard.DailyRaisedPointResponse */
export interface DailyRaisedPointResponse {
  date: string;
  amountRaised: number;
}

/**
 * FundRise.Core.DTOs.OwnerDashboard.OwnerDailyRaisedResponse
 * (OwnerRaisedPerDayResponse in FE-08 naming)
 */
export interface OwnerRaisedPerDayResponse {
  campaignId: number;
  campaignTitle: string;
  days: DailyRaisedPointResponse[];
}

/** FundRise.Core.DTOs.OwnerDashboard.TierPledgesCountResponse */
export interface TierPledgesCountResponse {
  rewardTierId: number;
  title: string;
  pledgesCount: number;
}

/**
 * FundRise.Core.DTOs.OwnerDashboard.OwnerTierPledgesResponse
 * (OwnerPledgesPerTierResponse in FE-08 naming)
 */
export interface OwnerPledgesPerTierResponse {
  campaignId: number;
  campaignTitle: string;
  tiers: TierPledgesCountResponse[];
}
