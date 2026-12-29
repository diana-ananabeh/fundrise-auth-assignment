namespace FundRise.Core.DTOs.Reports;

public record FinancialReportFile(
    byte[] Content,
    string ContentType,
    string FileName);