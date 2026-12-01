using FundRise.Core.DTOs.Dashboard;
using FundRise.Core.Enums;
using FundRise.Core.Repository;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Infra.Repository;

public class AdminDashboardRepository(
    AppDbContext db,
    TimeProvider timeProvider) : IAdminDashboardRepository
{
    private const int CampaignFundingLimit = 10;

    public async Task<AdminDashboardKpiData> GetKpisAsync(
        CancellationToken cancellationToken = default)
    {
        var now = timeProvider.GetUtcNow().UtcDateTime;

        var monthStart = new DateTime(
            now.Year, now.Month, 1,
            0, 0, 0, DateTimeKind.Utc);

        var nextMonthStart = monthStart.AddMonths(1);
        var last90Days = now.AddDays(-90);

        // KPI 1: Live campaigns
        var liveCampaigns = await db.Campaigns
            .AsNoTracking()
            .CountAsync(
                c => c.Status == CampaignStatus.Live,
                cancellationToken);

        // Paid pledges this month
        var paidPledges = db.Pledges
            .AsNoTracking()
            .Where(p =>
                p.Status == PledgeStatus.Paid &&
                p.PaidAt >= monthStart &&
                p.PaidAt < nextMonthStart);

        // KPI 2: Raised this month
        var raisedThisMonth = await paidPledges
            .SumAsync(
                p => (decimal?)p.Amount,
                cancellationToken) ?? 0m;

        // Campaigns closed in the last 90 days
        var closedCampaigns = db.Campaigns
            .AsNoTracking()
            .Where(c =>
                c.ClosedAt >= last90Days &&
                c.ClosedAt <= now);

        var successfulCampaigns = await closedCampaigns
            .CountAsync(
                c => c.Status == CampaignStatus.Successful,
                cancellationToken);

        var failedCampaigns = await closedCampaigns
            .CountAsync(
                c => c.Status == CampaignStatus.Failed,
                cancellationToken);

        // KPI 4: Distinct backers this month
        var backersThisMonth = await paidPledges
            .Select(p => p.BackerId)
            .Distinct()
            .CountAsync(cancellationToken);

        return new AdminDashboardKpiData(
            liveCampaigns,
            raisedThisMonth,
            successfulCampaigns,
            failedCampaigns,
            backersThisMonth);
    }

    public async Task<List<MonthlyRaisedData>> GetMonthlyRaisedAsync(
        DateTime startDate,
        DateTime endDate,
        CancellationToken cancellationToken = default)
    {
        return await db.Pledges
            .AsNoTracking()
            .Where(p =>
                p.Status == PledgeStatus.Paid &&
                p.PaidAt.HasValue &&
                p.PaidAt.Value >= startDate &&
                p.PaidAt.Value < endDate)
            .GroupBy(p => new
            {
                Year = p.PaidAt!.Value.Year,
                Month = p.PaidAt!.Value.Month
            })
            .OrderBy(g => g.Key.Year)
            .ThenBy(g => g.Key.Month)
            .Select(g => new MonthlyRaisedData(
                g.Key.Year,
                g.Key.Month,
                g.Sum(p => p.Amount)))
            .ToListAsync(cancellationToken);
    }

    public async Task<List<CampaignFundingData>> GetCampaignFundingAsync(
        CancellationToken cancellationToken = default)
    {
        var now = timeProvider.GetUtcNow().UtcDateTime;

        return await db.Campaigns
            .AsNoTracking()
            .Where(c =>
                c.Status == CampaignStatus.Live &&
                c.EndDate.HasValue &&
                c.EndDate.Value > now)
            .OrderBy(c => c.EndDate)
            .ThenBy(c => c.Id)
            .Take(CampaignFundingLimit)
            .Select(c => new CampaignFundingData(
                c.Id,
                c.Title,
                c.Goal,
                c.RaisedAmount,
                c.EndDate!.Value))
            .ToListAsync(cancellationToken);
    }
}
