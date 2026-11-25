using FundRise.Core.Entities;

namespace FundRise.Core.Repository;

public interface IPledgeRepository
{
    Task<Campaign?> GetCampaignAsync(int campaignId);

    Task<RewardTier?> GetRewardTierAsync(int rewardTierId);

    Task<Pledge> CreatePendingPledgeAsync(Pledge pledge);

    Task UpdateGatewayReferenceAsync(
        int pledgeId,
        string gatewayReference);

    Task MarkPledgeFailedAsync(int pledgeId);
}