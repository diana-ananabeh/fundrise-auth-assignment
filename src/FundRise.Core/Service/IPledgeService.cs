using FundRise.Core.DTOs.Payments;

namespace FundRise.Core.Service;

public interface IPledgeService
{
    Task<CreatePledgeResponse> CreatePledgeAsync(
        int backerId,
        CreatePledgeRequest request);

    Task<CapturePledgeResponse> CapturePledgeAsync(
        int backerId,
        string orderId);
}