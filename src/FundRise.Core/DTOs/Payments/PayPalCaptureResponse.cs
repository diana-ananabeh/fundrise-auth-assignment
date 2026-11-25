namespace FundRise.Core.DTOs.Payments;

public record PayPalCaptureResponse(
    string Status,
    string? CaptureId,
    decimal? Amount = null,
    string? Currency = null
);