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
    // FR-16: Get campaign
    public async Task<Campaign?> GetCampaignAsync(int campaignId)
    {
        return await context.Campaigns
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == campaignId);
    }

    // FR-16: Get reward tier
    public async Task<RewardTier?> GetRewardTierAsync(int rewardTierId)
    {
        return await context.RewardTiers
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == rewardTierId);
    }

    // FR-16: Create pending pledge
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
                throw new ConflictException(
                    "Reward tier is unavailable.");
            }
        }

        context.Pledges.Add(pledge);

        await context.SaveChangesAsync();

        await transaction.CommitAsync();

        return pledge;
    }

    // FR-16: Save PayPal order ID
    public async Task UpdateGatewayReferenceAsync(
        int pledgeId,
        string gatewayReference)
    {
        var pledge = await context.Pledges
            .FirstAsync(x => x.Id == pledgeId);

        pledge.GatewayReference = gatewayReference;

        await context.SaveChangesAsync();
    }

    // FR-16: Handle confirmed order creation failure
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

    // FR-17: Find pledge using PayPal order ID
    public async Task<Pledge?> GetPledgeByGatewayReferenceAsync(
        string orderId)
    {
        return await context.Pledges
            .AsNoTracking()
            .FirstOrDefaultAsync(
                x => x.GatewayReference == orderId);
    }

    // FR-17: Mark pledge as failed and release reward tier
    public async Task MarkCaptureFailedAsync(int pledgeId)
    {
        if (context.Database.CurrentTransaction is null)
        {
            throw new InvalidOperationException(
                "A capture transaction is required.");
        }

        var pledge = await context.Pledges
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == pledgeId);

        if (pledge is null)
        {
            throw new NotFoundException("Pledge not found.");
        }

        var updatedRows = await context.Pledges
            .Where(x =>
                x.Id == pledgeId &&
                x.Status == PledgeStatus.Pending)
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
    }

    // FR-17: Mark pledge as paid and update campaign totals
    public async Task MarkPledgePaidAsync(
        int pledgeId,
        string captureId)
    {
        if (context.Database.CurrentTransaction is null)
        {
            throw new InvalidOperationException(
                "A capture transaction is required.");
        }

        var pledge = await context.Pledges
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == pledgeId);

        if (pledge is null)
        {
            throw new NotFoundException("Pledge not found.");
        }

        var alreadyBacked = await context.Pledges
            .AnyAsync(x =>
                x.CampaignId == pledge.CampaignId &&
                x.BackerId == pledge.BackerId &&
                x.Id != pledge.Id &&
                x.Status == PledgeStatus.Paid);

        var paidAt = DateTime.UtcNow;

        var updatedRows = await context.Pledges
            .Where(x =>
                x.Id == pledgeId &&
                x.Status == PledgeStatus.Pending)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(
                    x => x.Status,
                    PledgeStatus.Paid)
                .SetProperty(
                    x => x.CaptureId,
                    captureId)
                .SetProperty(
                    x => x.PaidAt,
                    paidAt));

        if (updatedRows == 0)
            return;

        int backersIncrease = alreadyBacked ? 0 : 1;

        await context.Campaigns
            .Where(x => x.Id == pledge.CampaignId)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(
                    x => x.RaisedAmount,
                    x => x.RaisedAmount + pledge.Amount)
                .SetProperty(
                    x => x.BackersCount,
                    x => x.BackersCount + backersIncrease));
    }

    // FR-17: Execute capture inside a single transaction
    public async Task<T> ExecuteCaptureTransactionAsync<T>(
        string orderId,
        Func<Task<T>> operation)
    {
        await using var transaction =
            await context.Database.BeginTransactionAsync();

        var pledge = await context.Pledges
            .AsNoTracking()
            .FirstOrDefaultAsync(
                x => x.GatewayReference == orderId);

        if (pledge is null)
        {
            throw new NotFoundException("Pledge not found.");
        }

        // Lock campaign to prevent concurrent capture operations
        // and campaign status changes during payment capture.
        var campaigns = await context.Campaigns
            .FromSqlInterpolated(
                $"""
                SELECT * FROM "Campaigns"
                WHERE "Id" = {pledge.CampaignId}
                FOR NO KEY UPDATE
                """)
            .AsNoTracking()
            .ToListAsync();

        if (campaigns.Count == 0)
        {
            throw new NotFoundException("Campaign not found.");
        }

        var result = await operation();

        await transaction.CommitAsync();

        return result;
    }
    // FR-18: Get all pledges belonging to the current backer
    public async Task<List<Pledge>> GetMyPledgesAsync(int backerId)
    {
        return await context.Pledges
            .AsNoTracking()
            .Include(x => x.Campaign)
            .Include(x => x.RewardTier)
            .Where(x => x.BackerId == backerId)
            .OrderByDescending(x => x.CreatedAt)
            .ToListAsync();
    }

    // FR-18: Get a specific pledge belonging to the current backer
    public async Task<Pledge?> GetMyPledgeByIdAsync(
        int pledgeId,
        int backerId)
    {
        return await context.Pledges
            .AsNoTracking()
            .Include(x => x.Campaign)
            .Include(x => x.RewardTier)
            .Include(x => x.Backer)
            .FirstOrDefaultAsync(x =>
                x.Id == pledgeId &&
                x.BackerId == backerId);
    }
    // FR-21: Get every Paid pledge of a campaign
    public async Task<List<Pledge>> GetPaidPledgesByCampaignAsync(
        int campaignId)
    {
        return await context.Pledges
            .AsNoTracking()
            .Where(x =>
                x.CampaignId == campaignId &&
                x.Status == PledgeStatus.Paid)
            .OrderBy(x => x.Id)
            .ToListAsync();
    }

    // FR-21: Paid -> Refunded
    public async Task<bool> MarkPledgeRefundedAsync(
        int pledgeId,
        string refundReference)
    {
        var refundedAt = DateTime.UtcNow;

        // The Status check makes this safe: if two runs finish the same pledge,
        // only the first one changes a row.
        var updatedRows = await context.Pledges
            .Where(x =>
                x.Id == pledgeId &&
                x.Status == PledgeStatus.Paid)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(
                    x => x.Status,
                    PledgeStatus.Refunded)
                .SetProperty(
                    x => x.RefundReference,
                    refundReference)
                .SetProperty(
                    x => x.RefundedAt,
                    refundedAt));

        return updatedRows == 1;
    }
    // JOB-03: Find pending pledges that have expired.
    public async Task<List<Pledge>> GetExpiredPendingPledgesAsync(
        DateTime cutoff)
    {
        return await context.Pledges
            .AsNoTracking()
            .Where(x =>
                x.Status == PledgeStatus.Pending &&
                x.CreatedAt <= cutoff)
            .OrderBy(x => x.Id)
            .ToListAsync();
    }
    // JOB-03: Expire a pending pledge and release its reward tier.
    public async Task<bool> ExpirePendingPledgeAsync(
        int pledgeId,
        DateTime cutoff,
        Func<Pledge, Task<bool>> canExpire)
    {
        await using var transaction =
            await context.Database.BeginTransactionAsync();

        var pledge = await context.Pledges
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == pledgeId);

        if (pledge is null)
            return false;

        // Use the same campaign lock as payment capture.
        var campaigns = await context.Campaigns
            .FromSqlInterpolated(
                $"""
            SELECT * FROM "Campaigns"
            WHERE "Id" = {pledge.CampaignId}
            FOR NO KEY UPDATE
            """)
            .AsNoTracking()
            .ToListAsync();

        if (campaigns.Count == 0)
            return false;

        // Reload the pledge after acquiring the lock.
        pledge = await context.Pledges
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == pledgeId);

        if (pledge is null ||
            pledge.Status != PledgeStatus.Pending ||
            pledge.CreatedAt > cutoff)
        {
            return false;
        }

        // Verify that the payment can safely expire.
        if (!await canExpire(pledge))
            return false;

        // Change the pledge status only if it is still eligible.
        var updatedRows = await context.Pledges
            .Where(x =>
                x.Id == pledgeId &&
                x.Status == PledgeStatus.Pending &&
                x.CreatedAt <= cutoff &&
                x.GatewayReference == pledge.GatewayReference)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(
                    x => x.Status,
                    PledgeStatus.Failed));

        if (updatedRows == 0)
            return false;

        // Release the reserved reward tier place.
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

        return true;
    }
}