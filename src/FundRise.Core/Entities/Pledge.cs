using FundRise.Core.Enums;

namespace FundRise.Core.Entities;

public class Pledge
{
    public int Id { get; set; }

    public int CampaignId { get; set; }
    public Campaign? Campaign { get; set; }

    public int BackerId { get; set; }
    public User? Backer { get; set; }

    // null when the backer did not choose a reward tier
    public int? RewardTierId { get; set; }
    public RewardTier? RewardTier { get; set; }

    public decimal Amount { get; set; }
    public PledgeStatus Status { get; set; } = PledgeStatus.Pending;

    // The PayPal order id. null until the order is created. Unique, so one payment is never counted twice.
    public string? GatewayReference { get; set; }

    // Needed to refund through PayPal
    public string? CaptureId { get; set; }

    public DateTime CreatedAt { get; set; }
    public DateTime? PaidAt { get; set; }

    public string? RefundReference { get; set; }
    public DateTime? RefundedAt { get; set; }
}
