namespace FundRise.Core.DTOs.Payments;

public record MyPledgeResponse(
    int PledgeId,
    int CampaignId,
    string CampaignTitle,
    decimal Amount,
    string? RewardTitle,
    string Status,
    DateTime CreatedAt,
    DateTime? PaidAt,
    bool CanDownloadReceipt
);