using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Social;
using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Core.Exceptions;
using FundRise.Core.Repository;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace FundRise.Infra.Repository;

public class EfCampaignFollowerRepository(AppDbContext db) : ICampaignFollowerRepository
{
    public async Task<CampaignStatus?> GetCampaignStatusAsync(int campaignId, CancellationToken ct = default)
    {
        return await db.Campaigns
            .AsNoTracking()
            .Where(c => c.Id == campaignId)
            .Select(c => (CampaignStatus?)c.Status)
            .FirstOrDefaultAsync(ct);
    }

    public async Task<(int OwnerId, CampaignStatus Status, string Title)?> GetCampaignSummaryAsync(
        int campaignId,
        CancellationToken ct = default)
    {
        var campaign = await db.Campaigns
            .AsNoTracking()
            .Where(c => c.Id == campaignId)
            .Select(c => new { c.OwnerId, c.Status, c.Title })
            .FirstOrDefaultAsync(ct);

        return campaign is null ? null : (campaign.OwnerId, campaign.Status, campaign.Title);
    }

    public async Task<bool> ExistsAsync(int campaignId, int userId, CancellationToken ct = default)
    {
        return await db.CampaignFollowers
            .AsNoTracking()
            .AnyAsync(f => f.CampaignId == campaignId && f.UserId == userId, ct);
    }

    public async Task AddAsync(CampaignFollower follower, CancellationToken ct = default)
    {
        await db.CampaignFollowers.AddAsync(follower, ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException
        {
            SqlState: PostgresErrorCodes.UniqueViolation
        })
        {
            throw new ConflictException("You are already following this campaign.");
        }
    }

    public async Task<bool> RemoveAsync(int campaignId, int userId, CancellationToken ct = default)
    {
        var deleted = await db.CampaignFollowers
            .Where(f => f.CampaignId == campaignId && f.UserId == userId)
            .ExecuteDeleteAsync(ct);

        return deleted > 0;
    }

    public async Task<PagedResult<FollowedCampaignDto>> GetFollowedCampaignsAsync(
        int userId,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        var query = db.CampaignFollowers
            .AsNoTracking()
            .Where(f => f.UserId == userId);

        var totalCount = await query.CountAsync(ct);

        var items = await query
            .OrderByDescending(f => f.FollowedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(f => new FollowedCampaignDto(
                f.CampaignId,
                f.Campaign!.Title,
                f.Campaign.Summary,
                f.Campaign.Goal,
                f.Campaign.RaisedAmount,
                f.Campaign.BackersCount,
                f.Campaign.CoverImageUrl,
                f.Campaign.Status.ToString(),
                f.Campaign.EndDate,
                f.FollowedAt))
            .ToListAsync(ct);

        return new PagedResult<FollowedCampaignDto>(items, totalCount, page, pageSize);
    }
}