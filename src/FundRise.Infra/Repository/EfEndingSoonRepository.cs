using FundRise.Core.Enums;
using FundRise.Core.Repository;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Infra.Repository;

public class EfEndingSoonRepository(AppDbContext db) : IEndingSoonRepository
{
    public async Task<List<(int Id, string Title, DateTime EndDate)>> GetLiveCampaignsEndingWithinAsync(
        DateTime fromUtc,
        DateTime toUtc,
        CancellationToken ct = default)
    {
        var campaigns = await db.Campaigns
            .AsNoTracking()
            .Where(c => c.Status == CampaignStatus.Live && c.EndDate > fromUtc && c.EndDate <= toUtc)
            .Select(c => new { c.Id, c.Title, c.EndDate })
            .ToListAsync(ct);

        return campaigns.Select(c => (c.Id, c.Title, c.EndDate!.Value)).ToList();
    }

    public async Task<Dictionary<int, List<int>>> GetFollowerIdsByCampaignAsync(
        IEnumerable<int> campaignIds,
        CancellationToken ct = default)
    {
        var ids = campaignIds.Distinct().ToList();
        if (ids.Count == 0)
            return [];

        var followers = await db.CampaignFollowers
            .AsNoTracking()
            .Where(f => ids.Contains(f.CampaignId))
            .Select(f => new { f.CampaignId, f.UserId })
            .ToListAsync(ct);

        return followers
            .GroupBy(f => f.CampaignId)
            .ToDictionary(
                g => g.Key,
                g => g.Select(x => x.UserId).Distinct().ToList());
    }
}
