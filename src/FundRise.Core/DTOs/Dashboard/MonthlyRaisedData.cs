namespace FundRise.Core.DTOs.Dashboard;

public record MonthlyRaisedData(
    int Year,
    int Month,
    decimal AmountRaised);
