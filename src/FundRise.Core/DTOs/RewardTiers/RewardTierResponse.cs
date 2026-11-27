namespace FundRise.Core.DTOs.RewardTiers;

public record RewardTierResponse(
    int Id,
    int CampaignId,
    string Title,
    string Description,
    decimal MinAmount,
    int? Limit
);