using FundRise.Core.DTOs.Reports;
using FundRise.Core.Service;

namespace FundRise.Infra.Service;

public class FinancialReportService(
    IFinancialReportDataService dataService,
    ExcelReportGenerator excelGenerator,
    PdfReportGenerator pdfGenerator)
    : IFinancialReportService
{
    public async Task<FinancialReportFile> ExportExcelAsync(
        FinancialReportRequest request,
        CancellationToken cancellationToken = default)
    {
        var reportData = await dataService.GetReportDataAsync(
            request,
            cancellationToken);

        var content = excelGenerator.Generate(
            reportData.Campaigns,
            reportData.StartDate,
            reportData.EndDate);

        var fileName =
            $"FundRise-Financial-Report-" +
            $"{reportData.StartDate:yyyy-MM-dd}-" +
            $"{reportData.EndDate:yyyy-MM-dd}.xlsx";

        return new FinancialReportFile(
            content,
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            fileName);
    }

    public async Task<FinancialReportFile> ExportPdfAsync(
        FinancialReportRequest request,
        CancellationToken cancellationToken = default)
    {
        var reportData = await dataService.GetReportDataAsync(
            request,
            cancellationToken);

        var content = pdfGenerator.Generate(
            reportData.Campaigns,
            reportData.StartDate,
            reportData.EndDate);

        var fileName =
            $"FundRise-Financial-Report-" +
            $"{reportData.StartDate:yyyy-MM-dd}-" +
            $"{reportData.EndDate:yyyy-MM-dd}.pdf";

        return new FinancialReportFile(
            content,
            "application/pdf",
            fileName);
    }
}