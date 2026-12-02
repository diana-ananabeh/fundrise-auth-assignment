namespace FundRise.Core.DTOs.OwnerDashboard;

public record OwnerTierPledgesResponse(
    int CampaignId,
    string CampaignTitle,
    List<TierPledgesCountResponse> Tiers);
