using FundRise.Core.Entities;

namespace FundRise.Core.Repository;

public interface IRewardTierRepository
{
    Task AddAsync(RewardTier rewardTier);

    Task<List<RewardTier>> GetByCampaignIdAsync(int campaignId);

    // Checked in the database with AnyAsync, no need to load the tiers
    Task<bool> AnyByCampaignIdAsync(int campaignId);

    Task<RewardTier?> GetByIdAsync(int campaignId, int rewardTierId);

    Task UpdateAsync(RewardTier rewardTier);

    Task DeleteAsync(RewardTier rewardTier);
}
