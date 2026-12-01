using FundRise.Core.Enums;

namespace FundRise.Core.DTOs.Campaigns;

// One card of the public campaign list (FR-11): only what a card needs, never the full story
public record CampaignListItemResponse(
    int Id,
    string Title,
    string Summary,
    string? CoverImageUrl,
    int CategoryId,
    string CategoryName,
    string OwnerName,
    decimal Goal,
    decimal RaisedAmount,
    int BackersCount,
    CampaignStatus Status,
    DateTime? EndDate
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
