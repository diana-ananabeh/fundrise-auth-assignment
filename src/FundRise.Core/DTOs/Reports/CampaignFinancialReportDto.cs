using FundRise.Core.Enums;

namespace FundRise.Core.DTOs.Reports;

public record CampaignFinancialReportDto(
    int CampaignId,
    string CampaignTitle,
    decimal Goal,
    decimal RaisedAmount,
    int PledgeCount,
    decimal RefundedAmount,
    CampaignStatus Status,
    DateTime ClosedAt)
{
    public decimal NetAmount =>
        RaisedAmount - RefundedAmount;
}