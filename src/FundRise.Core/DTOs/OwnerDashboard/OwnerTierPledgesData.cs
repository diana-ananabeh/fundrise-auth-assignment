namespace FundRise.Core.DTOs.OwnerDashboard;

public record OwnerTierPledgesData(
    int CampaignId,
    string CampaignTitle,
    int RewardTierId,
    string RewardTierTitle,
    int PledgesCount);
