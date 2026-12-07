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

    // FR-18: Get all pledges belonging to the current backer
    Task<List<Pledge>> GetMyPledgesAsync(int backerId);

    // FR-18: Get a specific pledge belonging to the current backer
    Task<Pledge?> GetMyPledgeByIdAsync(
        int pledgeId,
        int backerId);

    // FR-21: Get every Paid pledge of a campaign
    Task<List<Pledge>> GetPaidPledgesByCampaignAsync(int campaignId);

    // FR-21: Paid -> Refunded. Returns false if the pledge was no longer Paid.
    Task<bool> MarkPledgeRefundedAsync(
        int pledgeId,
        string refundReference);
    // JOB-03: Find expired pending pledges.
    Task<List<Pledge>> GetExpiredPendingPledgesAsync(
        DateTime cutoff);
    // JOB-03: Expire a pending pledge and release its tier.
    Task<bool> ExpirePendingPledgeAsync(
        int pledgeId,
        DateTime cutoff,
        Func<Pledge, Task<bool>> canExpire);
}