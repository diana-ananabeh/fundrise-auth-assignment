namespace FundRise.Core.DTOs.Reports;

public record FinancialReportData(
    DateOnly StartDate,
    DateOnly EndDate,
    IReadOnlyList<CampaignFinancialReportDto> Campaigns);