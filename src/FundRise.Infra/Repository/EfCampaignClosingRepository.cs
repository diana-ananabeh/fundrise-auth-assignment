using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Core.Repository;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Infra.Repository;

public class EfCampaignClosingRepository(AppDbContext db) : ICampaignClosingRepository
{
    public Task<List<Campaign>> GetEndedLiveCampaignsAsync(DateTime now, CancellationToken ct = default)
    {
        return db.Campaigns
            .Where(c => c.Status == CampaignStatus.Live && c.EndDate <= now)
            .ToListAsync(ct);
    }

    public Task SaveChangesAsync(CancellationToken ct = default)
    {
        return db.SaveChangesAsync(ct);
    }

    public async Task<Dictionary<int, List<int>>> GetRecipientIdsByCampaignAsync(
        IEnumerable<int> campaignIds,
        CancellationToken ct = default)
    {
        var ids = campaignIds.Distinct().ToList();
        if (ids.Count == 0)
            return [];

        var followers = await db.CampaignFollowers
            .AsNoTracking()
            .Where(f => ids.Contains(f.CampaignId))
            .Select(f => new { f.CampaignId, UserId = f.UserId })
            .ToListAsync(ct);

        var paidBackers = await db.Pledges
            .AsNoTracking()
            .Where(p => ids.Contains(p.CampaignId) && p.Status == PledgeStatus.Paid)
            .Select(p => new { p.CampaignId, UserId = p.BackerId })
            .ToListAsync(ct);

        return followers
            .Concat(paidBackers)
            .GroupBy(x => x.CampaignId)
            .ToDictionary(
                g => g.Key,
                g => g.Select(x => x.UserId).Distinct().ToList());
    }
}
