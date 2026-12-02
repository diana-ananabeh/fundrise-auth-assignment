using FundRise.Core.DTOs.Reports;

namespace FundRise.Core.Service;

public interface IFinancialReportDataService
{
    Task<FinancialReportData> GetReportDataAsync(
        FinancialReportRequest request,
        CancellationToken cancellationToken = default);
}