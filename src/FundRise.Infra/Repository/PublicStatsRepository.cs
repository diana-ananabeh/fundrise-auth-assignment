using FundRise.Core.DTOs.Stats;
using FundRise.Core.Enums;
using FundRise.Core.Repository;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Infra.Repository;

public class PublicStatsRepository(AppDbContext db) : IPublicStatsRepository
{
    public async Task<PublicStatsResponse> GetPublicStatsAsync(
        CancellationToken cancellationToken = default)
    {
        var publicStatuses = new[]
        {
            CampaignStatus.Live,
            CampaignStatus.Successful,
            CampaignStatus.Failed
        };

        var publicCampaignsQuery = db.Campaigns
            .AsNoTracking()
            .Where(c => publicStatuses.Contains(c.Status));

        var publicCampaigns = await publicCampaignsQuery
            .CountAsync(cancellationToken);

        var liveCampaigns = await db.Campaigns
            .AsNoTracking()
            .CountAsync(c => c.Status == CampaignStatus.Live, cancellationToken);

        var successfulCampaigns = await db.Campaigns
            .AsNoTracking()
            .CountAsync(c => c.Status == CampaignStatus.Successful, cancellationToken);

        var paidPledges = db.Pledges
            .AsNoTracking()
            .Where(p => p.Status == PledgeStatus.Paid);

        var totalRaised = await paidPledges
            .SumAsync(p => (decimal?)p.Amount, cancellationToken) ?? 0m;

        var totalBackers = await paidPledges
            .Select(p => p.BackerId)
            .Distinct()
            .CountAsync(cancellationToken);

        // Unrounded average; service applies Math.Round(..., 1).
        var averageFundedPercent = await db.Campaigns
            .AsNoTracking()
            .Where(c => publicStatuses.Contains(c.Status) && c.Goal > 0)
            .AverageAsync(c => (decimal?)(c.RaisedAmount / c.Goal * 100m), cancellationToken) ?? 0m;


        return new PublicStatsResponse(
            publicCampaigns,
            liveCampaigns,
            successfulCampaigns,
            totalRaised,
            totalBackers,
            averageFundedPercent);
    }
}