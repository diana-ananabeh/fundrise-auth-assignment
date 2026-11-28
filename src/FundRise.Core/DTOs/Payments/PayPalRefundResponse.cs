namespace FundRise.Core.DTOs.Payments;

public record PayPalRefundResponse(
    string Status,
    string? RefundId
);
