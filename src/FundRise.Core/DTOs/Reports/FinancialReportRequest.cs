namespace FundRise.Core.DTOs.Reports;

public record FinancialReportRequest
{
    public DateOnly? StartDate { get; init; }

    public DateOnly? EndDate { get; init; }
}