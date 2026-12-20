namespace FundRise.Core.DTOs.Campaigns;

// One formula for "how much of the goal is funded", shared by every campaign DTO
// (CampaignResponse and CampaignListItemResponse), so they can never drift apart.
public static class CampaignFunding
{
    // Rounded to 1 decimal. It can be above 100 when a campaign passes its goal.
    // A goal of 0 (or less) gives 0 instead of a divide-by-zero.
    public static decimal PercentFunded(decimal raisedAmount, decimal goal)
        => goal > 0 ? Math.Round(raisedAmount / goal * 100m, 1) : 0m;
}
