
namespace FundRise.Core.DTOs.RewardTiers;

public class CreateRewardTierRequest
{
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public decimal MinAmount { get; set; }
    public int? Limit { get; set; }
}
