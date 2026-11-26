namespace FundRise.Core.DTOs.Payments;

public record PayPalOrderResponse(
    string OrderId,
    string? ApprovalUrl
);