using FundRise.Core.DTOs.Reports;
using FundRise.Core.Enums;
using FundRise.Core.Repository;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Infra.Repository;

public class FinancialReportRepository(AppDbContext db)
    : IFinancialReportRepository
{
    public async Task<List<CampaignFinancialReportDto>> GetReportAsync(
        DateTime startDate,
        DateTime endDateExclusive,
        int? ownerId,
        CancellationToken cancellationToken = default)
    {
        var query = db.Campaigns
            .AsNoTracking()
            .Where(c =>
                c.ClosedAt.HasValue &&
                c.ClosedAt.Value >= startDate &&
                c.ClosedAt.Value < endDateExclusive &&
                (c.Status == CampaignStatus.Successful ||
                 c.Status == CampaignStatus.Failed ||
                 c.Status == CampaignStatus.Cancelled));

        // Campaign owners can only export their own campaigns.
        // Admins receive all matching campaigns.
        if (ownerId.HasValue)
        {
            query = query.Where(c =>
                c.OwnerId == ownerId.Value);
        }

        return await query
            .OrderBy(c => c.ClosedAt)
            .ThenBy(c => c.Id)
            .Select(c => new CampaignFinancialReportDto(
                c.Id,
                c.Title,
                c.Goal,

                // Gross amount raised before refunds.
                c.Pledges
                    .Where(p =>
                        p.Status == PledgeStatus.Paid ||
                        p.Status == PledgeStatus.Refunded)
                    .Sum(p => (decimal?)p.Amount) ?? 0m,

                // Count all successfully captured pledges.
                c.Pledges.Count(p =>
                    p.Status == PledgeStatus.Paid ||
                    p.Status == PledgeStatus.Refunded),

                // Total completed refunds.
                c.Pledges
                    .Where(p =>
                        p.Status == PledgeStatus.Refunded)
                    .Sum(p => (decimal?)p.Amount) ?? 0m,

                c.Status,
                c.ClosedAt!.Value))
            .ToListAsync(cancellationToken);
    }
}