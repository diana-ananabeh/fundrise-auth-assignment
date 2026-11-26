
namespace FundRise.Core.DTOs.RewardTiers;

public class RewardTierResponse
{
    public int Id { get; set; }
    public int CampaignId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public decimal MinAmount { get; set; }
    public int? Limit { get; set; }
}

