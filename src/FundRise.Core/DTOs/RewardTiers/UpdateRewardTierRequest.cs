namespace FundRise.Core.DTOs.RewardTiers;

public record UpdateRewardTierRequest(
    string Title,
    string Description,
    decimal MinAmount,
    int? Limit
);