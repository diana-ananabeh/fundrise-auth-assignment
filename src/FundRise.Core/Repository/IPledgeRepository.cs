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

    Task<Pledge?> GetPledgeByGatewayReferenceAsync(
        string orderId);

    Task MarkCaptureFailedAsync(int pledgeId);

    Task MarkPledgePaidAsync(
        int pledgeId,
        string captureId);
     Task<T> ExecuteCaptureTransactionAsync<T>(
       string orderId,
       Func<Task<T>> operation);
}