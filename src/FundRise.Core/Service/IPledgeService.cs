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

    // FR-18: Get current backer's pledges
    Task<List<MyPledgeResponse>> GetMyPledgesAsync(
        int backerId);
    // FR-18: Download payment receipt
    Task<byte[]> GetReceiptAsync(int pledgeId, int backerId);
}