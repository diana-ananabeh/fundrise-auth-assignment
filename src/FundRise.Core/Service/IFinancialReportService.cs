using FundRise.Core.DTOs.Reports;

namespace FundRise.Core.Service;

public interface IFinancialReportService
{
    Task<FinancialReportFile> ExportExcelAsync(
        FinancialReportRequest request,
        CancellationToken cancellationToken = default);

    Task<FinancialReportFile> ExportPdfAsync(
        FinancialReportRequest request,
        CancellationToken cancellationToken = default);
}