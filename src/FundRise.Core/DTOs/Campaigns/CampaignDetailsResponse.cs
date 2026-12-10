using FundRise.Core.DTOs.CampaignUpdates;
using FundRise.Core.Enums;

namespace FundRise.Core.DTOs.Campaigns;

// The campaign page (FR-12): the campaign, its reward tiers and its latest updates
// INT-04: OwnerId + IsFollowing for the Angular campaign page (FE-22/23/25)
public record CampaignDetailsResponse(
    int Id,
    string Title,
    string Summary,
    string Story,
    string? CoverImageUrl,
    int CategoryId,
    string CategoryName,
    string OwnerName,
    int OwnerId,
    decimal Goal,
    decimal RaisedAmount,
    int BackersCount,
    CampaignStatus Status,
    DateTime? EndDate,
    IReadOnlyList<CampaignDetailsTierResponse> RewardTiers,
    IReadOnlyList<CampaignUpdateDto> Updates,
    bool IsFollowing = false
)
{
    // Progress bar value. It can be above 100 when a campaign passes its goal.
    public decimal PercentFunded => Goal > 0
        ? Math.Round(RaisedAmount / Goal * 100, 1)
        : 0;

    // Whole days left (rounded up). Only a Live campaign has days left.
    public int? DaysLeft => Status == CampaignStatus.Live && EndDate.HasValue
        ? Math.Max(0, (int)Math.Ceiling((EndDate.Value - DateTime.UtcNow).TotalDays))
        : null;
}