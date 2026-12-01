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
        var campaigns = await dataService.GetReportDataAsync(
            request,
            cancellationToken);

        var startDate = request.StartDate!.Value;
        var endDate = request.EndDate!.Value;

        cancellationToken.ThrowIfCancellationRequested();

        var content = excelGenerator.Generate(
            campaigns,
            startDate,
            endDate);

        var fileName =
            $"FundRise-Financial-Report-" +
            $"{startDate:yyyy-MM-dd}-" +
            $"{endDate:yyyy-MM-dd}.xlsx";

        return new FinancialReportFile(
            content,
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            fileName);
    }

    public async Task<FinancialReportFile> ExportPdfAsync(
        FinancialReportRequest request,
        CancellationToken cancellationToken = default)
    {
        var campaigns = await dataService.GetReportDataAsync(
            request,
            cancellationToken);

        var startDate = request.StartDate!.Value;
        var endDate = request.EndDate!.Value;

        cancellationToken.ThrowIfCancellationRequested();

        var content = pdfGenerator.Generate(
            campaigns,
            startDate,
            endDate);

        var fileName =
            $"FundRise-Financial-Report-" +
            $"{startDate:yyyy-MM-dd}-" +
            $"{endDate:yyyy-MM-dd}.pdf";

        return new FinancialReportFile(
            content,
            "application/pdf",
            fileName);
    }
}