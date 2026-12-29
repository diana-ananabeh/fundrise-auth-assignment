namespace FundRise.Core.DTOs.RewardTiers;

public record CreateRewardTierRequest(
    string Title,
    string Description,
    decimal MinAmount,
    int? Limit
);