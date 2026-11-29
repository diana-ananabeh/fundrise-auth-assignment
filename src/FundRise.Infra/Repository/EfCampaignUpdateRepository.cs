using FundRise.Core.DTOs;
using FundRise.Core.DTOs.CampaignUpdates;
using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Core.Repository;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Infra.Repository;

public class EfCampaignUpdateRepository(AppDbContext db) : ICampaignUpdateRepository
{
    public async Task<(int OwnerId, CampaignStatus Status)?> GetCampaignSummaryAsync(
        int campaignId,
        CancellationToken ct = default)
    {
        var campaign = await db.Campaigns
            .AsNoTracking()
            .Where(c => c.Id == campaignId)
            .Select(c => new { c.OwnerId, c.Status })
            .FirstOrDefaultAsync(ct);

        return campaign is null ? null : (campaign.OwnerId, campaign.Status);
    }

    public async Task AddAsync(CampaignUpdate update, CancellationToken ct = default)
    {
        await db.CampaignUpdates.AddAsync(update, ct);
        await db.SaveChangesAsync(ct);
    }

    public async Task<PagedResult<CampaignUpdateDto>> GetByCampaignIdAsync(
        int campaignId,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        var query = db.CampaignUpdates
            .AsNoTracking()
            .Where(u => u.CampaignId == campaignId);

        var totalCount = await query.CountAsync(ct);

        var items = await query
            .OrderByDescending(u => u.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(u => new CampaignUpdateDto(
                u.Id,
                u.CampaignId,
                u.Title,
                u.Text,
                u.ImageUrl,
                u.CreatedAt))
            .ToListAsync(ct);

        return new PagedResult<CampaignUpdateDto>(items, totalCount, page, pageSize);
    }
}
