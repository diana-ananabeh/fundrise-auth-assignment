using FundRise.Core.Entities;
using FundRise.Core.Repository;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Infra.Repository;

public class RewardTierRepository(AppDbContext context)
    : IRewardTierRepository
{
    public async Task AddAsync(RewardTier rewardTier)
    {
        await context.RewardTiers.AddAsync(rewardTier);
        await context.SaveChangesAsync();
    }

    public async Task<List<RewardTier>> GetByCampaignIdAsync(int campaignId)
    {
        return await context.RewardTiers
            .Where(t => t.CampaignId == campaignId)
            .ToListAsync();
    }

    public async Task<bool> AnyByCampaignIdAsync(int campaignId)
    {
        return await context.RewardTiers
            .AsNoTracking()
            .AnyAsync(t => t.CampaignId == campaignId);
    }

    public async Task<RewardTier?> GetByIdAsync(
        int campaignId,
        int rewardTierId)
    {
        return await context.RewardTiers
            .FirstOrDefaultAsync(t =>
                t.Id == rewardTierId &&
                t.CampaignId == campaignId);
    }

    public async Task UpdateAsync(RewardTier rewardTier)
    {
        context.RewardTiers.Update(rewardTier);
        await context.SaveChangesAsync();
    }

    public async Task DeleteAsync(RewardTier rewardTier)
    {
        context.RewardTiers.Remove(rewardTier);
        await context.SaveChangesAsync();
    }
}
