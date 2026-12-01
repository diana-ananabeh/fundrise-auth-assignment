namespace FundRise.Core.DTOs.Dashboard;

public record MonthlyRaisedResponse(
    string Month,
    decimal AmountRaised);
