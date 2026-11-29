using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Campaigns;
using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Core.Exceptions;
using FundRise.Core.Repository;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Infra.Repository;

public class CampaignRepository(AppDbContext db) : ICampaignRepository
{
    public async Task<Campaign?> GetByIdAsync(int id)
    {
        return await db.Campaigns
            .FirstOrDefaultAsync(c => c.Id == id);
    }

    public async Task<PagedResult<CampaignResponse>> GetPendingReviewAsync(
        int page, int pageSize)
    {
        var query = db.Campaigns
            .AsNoTracking()
            .Where(c => c.Status == CampaignStatus.PendingReview);

        var total = await query.CountAsync();

        // Oldest submission first, so the admin reviews in the order campaigns arrived
        var items = await query
            .OrderBy(c => c.SubmittedAt)
            .ThenBy(c => c.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(c => new CampaignResponse(
                c.Id,
                c.Title,
                c.Summary,
                c.Story,
                c.CategoryId,
                c.Goal,
                c.DurationDays,
                c.CoverImageUrl,
                c.Status,
                c.CreatedAt,
                c.SubmittedAt,
                c.LaunchedAt,
                c.EndDate,
                c.DecisionReason))
            .ToListAsync();

        return new PagedResult<CampaignResponse>(items, total, page, pageSize);
    }

    public async Task<PagedResult<CampaignResponse>> GetPagedByOwnerIdAsync(
        int ownerId, int page, int pageSize)
    {
        var query = db.Campaigns
            .AsNoTracking()
            .Where(c => c.OwnerId == ownerId);

        var total = await query.CountAsync();

        // Newest first
        var items = await query
            .OrderByDescending(c => c.CreatedAt)
            .ThenByDescending(c => c.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(c => new CampaignResponse(
                c.Id,
                c.Title,
                c.Summary,
                c.Story,
                c.CategoryId,
                c.Goal,
                c.DurationDays,
                c.CoverImageUrl,
                c.Status,
                c.CreatedAt,
                c.SubmittedAt,
                c.LaunchedAt,
                c.EndDate,
                c.DecisionReason))
            .ToListAsync();

        return new PagedResult<CampaignResponse>(items, total, page, pageSize);
    }

    public async Task AddAsync(Campaign campaign)
    {
        await db.Campaigns.AddAsync(campaign);
        await db.SaveChangesAsync();
    }

    // The campaign always comes from GetByIdAsync, so EF already tracks it
    // and knows which columns changed. No db.Campaigns.Update(...) needed.
    public async Task UpdateAsync(Campaign campaign)
    {
        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateConcurrencyException)
        {
            // Someone else changed the status after we loaded the campaign
            // (for example two admins approve and reject at the same time).
            throw new ConflictException(
                "This campaign was changed by someone else. Reload it and try again.");
        }
    }
}
