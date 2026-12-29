using FundRise.Core.Constants;
using FundRise.Core.DTOs.Reports;
using FundRise.Core.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Controllers;

[ApiController]
[Route("api/reports/campaigns")]
[Authorize(Policy = Policies.OwnerOrAdmin)]
public class ReportsController(
    IFinancialReportService reportService) : ControllerBase
{
    [HttpGet("excel")]
    [EndpointSummary("Export campaign financial report as Excel")]
    [EndpointDescription(
        "Exports closed campaigns within the selected UTC date range. " +
        "Admins can export all matching campaigns. " +
        "Campaign owners can export only their own campaigns. " +
        "Financial values represent lifetime totals as of export time.")]
    [ProducesResponseType(
        typeof(FileResult),
        StatusCodes.Status200OK,
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")]
    [ProducesResponseType(typeof(ProblemDetails), 400)]
    [ProducesResponseType(typeof(ProblemDetails), 401)]
    [ProducesResponseType(typeof(ProblemDetails), 403)]
    public async Task<IActionResult> ExportExcel(
        [FromQuery] FinancialReportRequest request,
        CancellationToken cancellationToken)
    {
        var report = await reportService.ExportExcelAsync(
            request,
            cancellationToken);

        return File(
            report.Content,
            report.ContentType,
            report.FileName);
    }

    [HttpGet("pdf")]
    [EndpointSummary("Export campaign financial report as PDF")]
    [EndpointDescription(
        "Exports closed campaigns within the selected UTC date range. " +
        "Admins can export all matching campaigns. " +
        "Campaign owners can export only their own campaigns. " +
        "Financial values represent lifetime totals as of export time.")]
    [ProducesResponseType(
        typeof(FileResult),
        StatusCodes.Status200OK,
        "application/pdf")]
    [ProducesResponseType(typeof(ProblemDetails), 400)]
    [ProducesResponseType(typeof(ProblemDetails), 401)]
    [ProducesResponseType(typeof(ProblemDetails), 403)]
    public async Task<IActionResult> ExportPdf(
        [FromQuery] FinancialReportRequest request,
        CancellationToken cancellationToken)
    {
        var report = await reportService.ExportPdfAsync(
            request,
            cancellationToken);

        return File(
            report.Content,
            report.ContentType,
            report.FileName);
    }
}