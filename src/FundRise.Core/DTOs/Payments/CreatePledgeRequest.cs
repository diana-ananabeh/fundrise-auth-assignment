namespace FundRise.Core.DTOs.Payments;

public record CreatePledgeRequest(
    int CampaignId,
    decimal Amount,
    int? RewardTierId
);
