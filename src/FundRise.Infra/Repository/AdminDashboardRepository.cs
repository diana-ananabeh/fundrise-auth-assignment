using FundRise.Core.DTOs.Dashboard;
using FundRise.Core.Enums;
using FundRise.Core.Repository;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Infra.Repository;

public class AdminDashboardRepository(
    AppDbContext db) : IAdminDashboardRepository
{
    public async Task<AdminDashboardKpiResponse> GetKpisAsync(
        CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;

        var monthStart = new DateTime(
            now.Year, now.Month, 1,
            0, 0, 0, DateTimeKind.Utc);

        var nextMonthStart = monthStart.AddMonths(1);
        var last90Days = now.AddDays(-90);

        // KPI 1: Live campaigns
        var liveCampaigns = await db.Campaigns
            .CountAsync(
                c => c.Status == CampaignStatus.Live,
                cancellationToken);

        // Paid pledges this month
        var paidPledges = db.Pledges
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

        var totalClosed =
            successfulCampaigns + failedCampaigns;

        // KPI 3: Success rate
        var successRate = totalClosed == 0
            ? 0m
            : Math.Round(
                (decimal)successfulCampaigns /
                totalClosed * 100m, 2);

        // KPI 4: Distinct backers this month
        var backersThisMonth = await paidPledges
            .Select(p => p.BackerId)
            .Distinct()
            .CountAsync(cancellationToken);

        return new AdminDashboardKpiResponse
        {
            LiveCampaigns = liveCampaigns,
            RaisedThisMonth = raisedThisMonth,
            SuccessRate = successRate,
            BackersThisMonth = backersThisMonth
        };
    }
}