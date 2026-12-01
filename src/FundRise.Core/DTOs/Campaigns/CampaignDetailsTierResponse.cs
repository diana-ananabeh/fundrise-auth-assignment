namespace FundRise.Core.DTOs.Campaigns;

// One reward tier on the campaign page (FR-12)
public record CampaignDetailsTierResponse(
    int Id,
    string Title,
    string Description,
    decimal MinAmount,
    int? Limit,
    int ClaimedCount
)
{
    // How many places are left. null means the tier is unlimited.
    // ClaimedCount includes Pending pledges, because a Pending pledge reserves a place (brief 3.4).
    public int? PlacesLeft => Limit.HasValue
        ? Math.Max(0, Limit.Value - ClaimedCount)
        : null;
}
