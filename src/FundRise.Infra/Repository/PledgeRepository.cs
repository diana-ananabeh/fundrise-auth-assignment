using FundRise.Core.Entities;
using FundRise.Core.Repository;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;
using FundRise.Core.Enums;
using FundRise.Core.Exceptions;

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
            throw new ConflictException("Reward tier is unavailable.");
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
    public async Task MarkPledgeFailedAsync(int pledgeId)
{
    await using var transaction =
        await context.Database.BeginTransactionAsync();

    var pledge = await context.Pledges
        .AsNoTracking()
        .FirstOrDefaultAsync(x => x.Id == pledgeId);

    if (pledge is null)
        return;

    var updatedRows = await context.Pledges
        .Where(x =>
            x.Id == pledgeId &&
            x.Status == PledgeStatus.Pending &&
            x.GatewayReference == null)
        .ExecuteUpdateAsync(setters => setters
            .SetProperty(
                x => x.Status,
                PledgeStatus.Failed));

    if (updatedRows == 0)
        return;

    if (pledge.RewardTierId.HasValue)
    {
        await context.RewardTiers
            .Where(x =>
                x.Id == pledge.RewardTierId.Value &&
                x.ClaimedCount > 0)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(
                    x => x.ClaimedCount,
                    x => x.ClaimedCount - 1));
    }

    await transaction.CommitAsync();
}
}
