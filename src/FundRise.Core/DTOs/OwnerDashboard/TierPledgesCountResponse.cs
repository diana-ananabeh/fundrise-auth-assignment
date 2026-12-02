namespace FundRise.Core.DTOs.OwnerDashboard;

public record TierPledgesCountResponse(
    int RewardTierId,
    string Title,
    int PledgesCount);
