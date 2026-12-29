using FundRise.Core.DTOs.Reports;

namespace FundRise.Core.Repository;

public interface IFinancialReportRepository
{
    Task<List<CampaignFinancialReportDto>> GetReportAsync(
        DateTime startDate,
        DateTime endDateExclusive,
        int? ownerId,
        CancellationToken cancellationToken = default);
}