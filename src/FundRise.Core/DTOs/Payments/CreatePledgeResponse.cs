namespace FundRise.Core.DTOs.Payments;

public record CreatePledgeResponse(
    int PledgeId,
    string GatewayReference,
    string ApprovalUrl
);
