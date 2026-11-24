using FundRise.Core.Entities;
using FundRise.Core.Repository;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Infra.Repository;

public class PledgeRepository(AppDbContext context)
    : IPledgeRepository
{
    public async Task<Campaign?> GetCampaignAsync(int campaignId)
    {
        return await context.Campaigns
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == campaignId);
    }

    public async Task<RewardTier?> GetRewardTierAsync(int rewardTierId)
    {
        return await context.RewardTiers
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == rewardTierId);
    }

   public async Task<Pledge> CreatePendingPledgeAsync(Pledge pledge)
{
    await using var transaction =
        await context.Database.BeginTransactionAsync();

    if (pledge.RewardTierId.HasValue)
    {
        var updatedRows = await context.RewardTiers
            .Where(x =>
                x.Id == pledge.RewardTierId.Value &&
                x.CampaignId == pledge.CampaignId &&
                pledge.Amount >= x.MinAmount &&
                (x.Limit == null || x.ClaimedCount < x.Limit))
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(
                    x => x.ClaimedCount,
                    x => x.ClaimedCount + 1));

        if (updatedRows == 0)
        {
            throw new InvalidOperationException(
                "Reward tier is unavailable.");
        }
    }

    context.Pledges.Add(pledge);

    await context.SaveChangesAsync();

    await transaction.CommitAsync();

    return pledge;
}


    public async Task UpdateGatewayReferenceAsync(
        int pledgeId,
        string gatewayReference)
    {
        var pledge = await context.Pledges
            .FirstAsync(x => x.Id == pledgeId);

        pledge.GatewayReference = gatewayReference;

        await context.SaveChangesAsync();
    }
}
