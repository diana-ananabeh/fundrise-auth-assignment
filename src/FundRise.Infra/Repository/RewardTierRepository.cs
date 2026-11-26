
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
}

