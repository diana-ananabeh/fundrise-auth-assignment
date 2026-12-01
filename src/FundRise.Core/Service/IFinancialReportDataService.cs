using FundRise.Core.DTOs.Reports;

namespace FundRise.Core.Service;

public interface IFinancialReportDataService
{
    Task<List<CampaignFinancialReportDto>> GetReportDataAsync(
        FinancialReportRequest request,
        CancellationToken cancellationToken = default);
}