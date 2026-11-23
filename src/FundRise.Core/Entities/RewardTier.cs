namespace FundRise.Core.Entities;

public class RewardTier
{
    public int Id { get; set; }

    public int CampaignId { get; set; }
    public Campaign? Campaign { get; set; }

    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public decimal MinAmount { get; set; }

    // null means unlimited
    public int? Limit { get; set; }

    // Places already taken. A Pending pledge reserves a place too.
    public int ClaimedCount { get; set; }

    public List<Pledge> Pledges { get; set; } = [];
}
