namespace FundRise.Core.DTOs.Payments;

public record CapturePledgeResponse(
    int PledgeId,
    string GatewayReference,
    string? CaptureId,
    decimal Amount,
    string Status,
    DateTime? PaidAt
);