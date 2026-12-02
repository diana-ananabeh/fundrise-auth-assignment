using FundRise.Core.DTOs.OwnerDashboard;
using FundRise.Core.Enums;
using FundRise.Core.Repository;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Infra.Repository;

public class OwnerDashboardRepository(AppDbContext db) : IOwnerDashboardRepository
{
    public async Task<List<OwnerDailyRaisedData>> GetRaisedPerDayAsync(
        int ownerId,
        CancellationToken cancellationToken = default)
    {
        // The OwnerId filter is applied in the database query itself.
        return await db.Pledges
            .AsNoTracking()
            .Where(p =>
                p.Campaign!.OwnerId == ownerId &&
                p.Status == PledgeStatus.Paid &&
                p.PaidAt != null)
            .GroupBy(p => new
            {
                p.CampaignId,
                CampaignTitle = p.Campaign!.Title,
                Year = p.PaidAt!.Value.Year,
                Month = p.PaidAt!.Value.Month,
                Day = p.PaidAt!.Value.Day
            })
            .OrderBy(g => g.Key.CampaignId)
            .ThenBy(g => g.Key.Year)
            .ThenBy(g => g.Key.Month)
            .ThenBy(g => g.Key.Day)
            .Select(g => new OwnerDailyRaisedData(
                g.Key.CampaignId,
                g.Key.CampaignTitle,
                g.Key.Year,
                g.Key.Month,
                g.Key.Day,
                g.Sum(p => p.Amount)))
            .ToListAsync(cancellationToken);
    }

    public async Task<List<OwnerTierPledgesData>> GetPledgesPerTierAsync(
        int ownerId,
        CancellationToken cancellationToken = default)
    {
        return await db.RewardTiers
            .AsNoTracking()
            .Where(t => t.Campaign!.OwnerId == ownerId)
            .OrderBy(t => t.CampaignId)
            .ThenBy(t => t.MinAmount)
            .ThenBy(t => t.Id)
            .Select(t => new OwnerTierPledgesData(
                t.CampaignId,
                t.Campaign!.Title,
                t.Id,
                t.Title,
                t.Pledges.Count(p => p.Status == PledgeStatus.Paid)))
            .ToListAsync(cancellationToken);
    }
}
