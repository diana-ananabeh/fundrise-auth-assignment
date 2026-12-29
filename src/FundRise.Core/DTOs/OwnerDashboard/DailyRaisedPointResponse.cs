namespace FundRise.Core.DTOs.OwnerDashboard;

public record DailyRaisedPointResponse(
    string Date,
    decimal AmountRaised);
