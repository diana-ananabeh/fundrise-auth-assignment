using FundRise.Core.Constants;
using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Campaigns;
using FundRise.Core.DTOs.CampaignUpdates;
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

    public async Task<(int OwnerId, CampaignStatus Status)?> GetOwnerAndStatusAsync(int id)
    {
        var campaign = await db.Campaigns
            .AsNoTracking()
            .Where(c => c.Id == id)
            .Select(c => new { c.OwnerId, c.Status })
            .FirstOrDefaultAsync();

        return campaign is null ? null : (campaign.OwnerId, campaign.Status);
    }

    // FR-12: three small queries (campaign, tiers, updates), none of them inside a loop.
    // Every query is read-only, so AsNoTracking and Select straight into what we return.
    // INT-04: OwnerId is selected here; IsFollowing is filled in CampaignService (needs current user).
    public async Task<CampaignDetailsResponse?> GetDetailsAsync(int id, int maxUpdates)
    {
        var campaign = await db.Campaigns
            .AsNoTracking()
            .Where(c => c.Id == id)
            .Select(c => new
            {
                c.Id,
                c.Title,
                c.Summary,
                c.Story,
                c.CoverImageUrl,
                c.CategoryId,
                CategoryName = c.Category!.Name,
                OwnerName = c.Owner!.FullName,
                c.OwnerId,
                c.Goal,
                c.RaisedAmount,
                c.BackersCount,
                c.Status,
                c.EndDate
            })
            .FirstOrDefaultAsync();

        if (campaign is null)
            return null;

        // Cheapest tier first. ThenBy(Id) keeps the order stable.
        var tiers = await db.RewardTiers
            .AsNoTracking()
            .Where(t => t.CampaignId == id)
            .OrderBy(t => t.MinAmount)
            .ThenBy(t => t.Id)
            .Select(t => new CampaignDetailsTierResponse(
                t.Id,
                t.Title,
                t.Description,
                t.MinAmount,
                t.Limit,
                t.ClaimedCount))
            .ToListAsync();

        // Newest update first, only the latest few
        var updates = await db.CampaignUpdates
            .AsNoTracking()
            .Where(u => u.CampaignId == id)
            .OrderByDescending(u => u.CreatedAt)
            .ThenByDescending(u => u.Id)
            .Take(maxUpdates)
            .Select(u => new CampaignUpdateDto(
                u.Id,
                u.CampaignId,
                u.Title,
                u.Text,
                u.ImageUrl,
                u.CreatedAt))
            .ToListAsync();

        return new CampaignDetailsResponse(
            campaign.Id,
            campaign.Title,
            campaign.Summary,
            campaign.Story,
            campaign.CoverImageUrl,
            campaign.CategoryId,
            campaign.CategoryName,
            campaign.OwnerName,
            campaign.OwnerId,
            campaign.Goal,
            campaign.RaisedAmount,
            campaign.BackersCount,
            campaign.Status,
            campaign.EndDate,
            tiers,
            updates,
            IsFollowing: false);
    }

    public async Task<PagedResult<CampaignListItemResponse>> GetPublicPagedAsync(
        int page, int pageSize, CampaignListRequest request)
    {
        var now = DateTime.UtcNow;

        // Brief section 2: the public only sees Live, Successful and Failed campaigns
        var query = db.Campaigns
            .AsNoTracking()
            .Where(c => c.Status == CampaignStatus.Live
                     || c.Status == CampaignStatus.Successful
                     || c.Status == CampaignStatus.Failed);

        // Search by title, ignoring upper/lower case. Contains (not LIKE) means a
        // "%" or "_" typed by the user is plain text, not a wildcard.
        if (!string.IsNullOrEmpty(request.Search))
        {
            var term = request.Search.ToLower();
            query = query.Where(c => c.Title.ToLower().Contains(term));
        }

        if (request.CategoryId.HasValue)
            query = query.Where(c => c.CategoryId == request.CategoryId.Value);

        if (request.Status.HasValue)
            query = query.Where(c => c.Status == request.Status.Value);

        // Ending soon: still Live and ending inside the window
        if (request.EndingSoon)
        {
            var limit = now.AddHours(CampaignListRules.EndingSoonHours);
            query = query.Where(c => c.Status == CampaignStatus.Live
                                  && c.EndDate > now
                                  && c.EndDate <= limit);
        }

        var total = await query.CountAsync();

        // ALWAYS order before Skip. The last ThenBy(Id) keeps the order stable when two
        // campaigns have the same value, so a campaign never shows on two pages.
        IOrderedQueryable<Campaign> ordered = request.Sort switch
        {
            CampaignSort.MostFunded => query
                .OrderByDescending(c => c.RaisedAmount)
                .ThenByDescending(c => c.Id),

            // Live (not yet past EndDate) first, closest end date first.
            // Then closed campaigns (Successful / Failed / expired Live) newest first.
            // Final ThenBy(Id) keeps paging stable.
            CampaignSort.EndingSoon => query
                .OrderBy(c => c.Status == CampaignStatus.Live && c.EndDate > now ? 0 : 1)
                .ThenBy(c => c.Status == CampaignStatus.Live && c.EndDate > now
                    ? c.EndDate
                    : DateTime.MaxValue)
                .ThenByDescending(c => c.Status != CampaignStatus.Live || c.EndDate <= now
                    ? (c.ClosedAt ?? c.EndDate)
                    : DateTime.MinValue)
                .ThenBy(c => c.Id),

            _ => query
                .OrderByDescending(c => c.LaunchedAt ?? c.CreatedAt)
                .ThenByDescending(c => c.Id)
        };

        // (page - 1) * pageSize can overflow an int for a huge page number.
        // Past int.MaxValue there is nothing to return, so the page is simply empty.
        var skip = (long)(page - 1) * pageSize;

        List<CampaignListItemResponse> items = [];

        if (skip <= int.MaxValue)
        {
            items = await ordered
                .Skip((int)skip)
                .Take(pageSize)
                .Select(c => new CampaignListItemResponse(
                    c.Id,
                    c.Title,
                    c.Summary,
                    c.CoverImageUrl,
                    c.CategoryId,
                    c.Category!.Name,
                    c.Owner!.FullName,
                    c.Goal,
                    c.RaisedAmount,
                    c.BackersCount,
                    c.Status,
                    c.EndDate))
                .ToListAsync();
        }

        return new PagedResult<CampaignListItemResponse>(items, total, page, pageSize);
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
                c.DecisionReason,
                c.RaisedAmount,
                c.BackersCount,
                c.Category != null ? c.Category.Name : null))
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
                c.DecisionReason,
                c.RaisedAmount,
                c.BackersCount,
                c.Category != null ? c.Category.Name : null))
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