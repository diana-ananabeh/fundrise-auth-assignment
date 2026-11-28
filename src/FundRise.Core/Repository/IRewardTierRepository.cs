using FundRise.Core.Entities;

namespace FundRise.Core.Repository;

public interface IRewardTierRepository
{
    Task AddAsync(RewardTier rewardTier);

    Task<List<RewardTier>> GetByCampaignIdAsync(int campaignId);

    Task<RewardTier?> GetByIdAsync(int campaignId, int rewardTierId);

    Task UpdateAsync(RewardTier rewardTier);

    Task DeleteAsync(RewardTier rewardTier);
}