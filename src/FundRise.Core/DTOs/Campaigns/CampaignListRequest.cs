using FundRise.Core.Enums;

namespace FundRise.Core.DTOs.Campaigns;

// The filters of the public campaign list (FR-11). Page and page size travel separately.
public record CampaignListRequest(
    string? Search,
    int? CategoryId,
    CampaignStatus? Status,
    bool EndingSoon,
    CampaignSort Sort
);
