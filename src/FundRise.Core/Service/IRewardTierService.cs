using FundRise.Core.DTOs.RewardTiers;

namespace FundRise.Core.Service;

public interface IRewardTierService
{
    Task<RewardTierResponse> CreateAsync(
        int campaignId,
        CreateRewardTierRequest request);

    Task<List<RewardTierResponse>> GetByCampaignIdAsync(
        int campaignId);

    Task<RewardTierResponse> UpdateAsync(
        int campaignId,
        int rewardTierId,
        UpdateRewardTierRequest request);

    Task DeleteAsync(
        int campaignId,
        int rewardTierId);
}