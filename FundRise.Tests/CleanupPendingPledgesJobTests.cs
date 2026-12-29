using FundRise.Core.DTOs.Payments;
using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Core.Exceptions;
using FundRise.Core.Repository;
using FundRise.Core.Service;
using FundRise.Infra.Jobs;
using Microsoft.Extensions.Logging.Abstractions;

namespace FundRise.Tests;

public class CleanupPendingPledgesJobTests
{
    private readonly FakePledgeRepository _repository = new();
    private readonly FakePayPalService _payPal = new();

    private CleanupPendingPledgesJob CreateJob()
    {
        return new CleanupPendingPledgesJob(
            _repository,
            _payPal,
            NullLogger<CleanupPendingPledgesJob>.Instance);
    }

    private Pledge AddExpiredPledge(string? orderId = null)
    {
        var pledge = new Pledge
        {
            Id = 1,
            Amount = 100m,
            Status = PledgeStatus.Pending,
            CreatedAt = DateTime.UtcNow.AddHours(-48),
            GatewayReference = orderId
        };

        _repository.Pledges.Add(pledge);

        return pledge;
    }

    [Fact]
    public async Task RunAsync_NoGatewayReference_ExpiresPledge()
    {
        var pledge = AddExpiredPledge();

        await CreateJob().RunAsync();

        Assert.Equal(PledgeStatus.Failed, pledge.Status);
        Assert.Equal(0, _payPal.CallCount);
    }

    [Theory]
    [InlineData("CREATED")]
    [InlineData("APPROVED")]
    [InlineData("SAVED")]
    [InlineData("VOIDED")]
    public async Task RunAsync_UnpaidOrder_ExpiresPledge(
        string status)
    {
        var pledge = AddExpiredPledge("ORDER-1");

        _payPal.Response = new PayPalCaptureResponse(
            status, null);

        await CreateJob().RunAsync();

        Assert.Equal(PledgeStatus.Failed, pledge.Status);
        Assert.Equal(1, _payPal.CallCount);
    }

    [Theory]
    [InlineData("COMPLETED", "CAPTURE-1")]
    [InlineData("PENDING", "CAPTURE-1")]
    [InlineData("COMPLETED", null)]
    [InlineData("UNKNOWN", null)]
    public async Task RunAsync_UncertainOrCapturedPayment_IsPreserved(
        string status,
        string? captureId)
    {
        var pledge = AddExpiredPledge("ORDER-1");

        _payPal.Response = new PayPalCaptureResponse(
            status, captureId);

        await CreateJob().RunAsync();

        Assert.Equal(PledgeStatus.Pending, pledge.Status);
        Assert.Equal(1, _payPal.CallCount);
    }

    [Fact]
    public async Task RunAsync_PayPalError_PreservesPledge()
    {
        var pledge = AddExpiredPledge("ORDER-1");

        _payPal.ShouldThrow = true;

        await CreateJob().RunAsync();

        Assert.Equal(PledgeStatus.Pending, pledge.Status);
    }

    [Fact]
    public async Task RunAsync_ExistingCaptureId_PreservesPledge()
    {
        var pledge = AddExpiredPledge("ORDER-1");

        pledge.CaptureId = "CAPTURE-1";

        await CreateJob().RunAsync();

        Assert.Equal(PledgeStatus.Pending, pledge.Status);
        Assert.Equal(0, _payPal.CallCount);
    }

    [Fact]
    public async Task RunAsync_Twice_ExpiresOnlyOnce()
    {
        var pledge = AddExpiredPledge();
        var job = CreateJob();

        await job.RunAsync();
        await job.RunAsync();

        Assert.Equal(PledgeStatus.Failed, pledge.Status);
        Assert.Equal(1, _repository.ExpiredCount);
    }

    [Fact]
    public async Task RunAsync_NoCandidates_DoesNothing()
    {
        await CreateJob().RunAsync();

        Assert.Equal(0, _repository.ExpiredCount);
        Assert.Equal(0, _payPal.CallCount);
    }

    private class FakePledgeRepository : IPledgeRepository
    {
        public List<Pledge> Pledges { get; } = [];

        public int ExpiredCount { get; private set; }

        public Task<List<Pledge>> GetExpiredPendingPledgesAsync(
            DateTime cutoff)
        {
            return Task.FromResult(Pledges
                .Where(p =>
                    p.Status == PledgeStatus.Pending &&
                    p.CreatedAt <= cutoff)
                .ToList());
        }

        public async Task<bool> ExpirePendingPledgeAsync(
            int pledgeId,
            DateTime cutoff,
            Func<Pledge, Task<bool>> canExpire)
        {
            var pledge = Pledges.FirstOrDefault(
                p => p.Id == pledgeId);

            if (pledge is null ||
                pledge.Status != PledgeStatus.Pending ||
                pledge.CreatedAt > cutoff)
            {
                return false;
            }

            if (!await canExpire(pledge))
                return false;

            pledge.Status = PledgeStatus.Failed;
            ExpiredCount++;

            return true;
        }

        public Task<Campaign?> GetCampaignAsync(int campaignId)
            => throw new NotImplementedException();

        public Task<RewardTier?> GetRewardTierAsync(int rewardTierId)
            => throw new NotImplementedException();

        public Task<Pledge> CreatePendingPledgeAsync(Pledge pledge)
            => throw new NotImplementedException();

        public Task UpdateGatewayReferenceAsync(
            int pledgeId, string gatewayReference)
            => throw new NotImplementedException();

        public Task MarkPledgeFailedAsync(int pledgeId)
            => throw new NotImplementedException();

        public Task<Pledge?> GetPledgeByGatewayReferenceAsync(
            string orderId)
            => throw new NotImplementedException();

        public Task MarkCaptureFailedAsync(int pledgeId)
            => throw new NotImplementedException();

        public Task MarkPledgePaidAsync(
            int pledgeId, string captureId)
            => throw new NotImplementedException();

        public Task<T> ExecuteCaptureTransactionAsync<T>(
            string orderId, Func<Task<T>> operation)
            => throw new NotImplementedException();

        public Task<List<Pledge>> GetMyPledgesAsync(int backerId)
            => throw new NotImplementedException();

        public Task<Pledge?> GetMyPledgeByIdAsync(
            int pledgeId, int backerId)
            => throw new NotImplementedException();

        public Task<List<Pledge>> GetPaidPledgesByCampaignAsync(
            int campaignId)
            => throw new NotImplementedException();

        public Task<bool> MarkPledgeRefundedAsync(
            int pledgeId, string refundReference)
            => throw new NotImplementedException();
    }

    private class FakePayPalService : IPayPalService
    {
        public int CallCount { get; private set; }

        public bool ShouldThrow { get; set; }

        public PayPalCaptureResponse Response { get; set; } =
            new("CREATED", null);

        public Task<PayPalCaptureResponse> GetCaptureDetailsAsync(
            string orderId)
        {
            CallCount++;

            if (ShouldThrow)
            {
                throw new ExternalServiceException(
                    "Unable to verify payment.");
            }

            return Task.FromResult(Response);
        }

        public Task<string> GetAccessTokenAsync()
            => throw new NotImplementedException();

        public Task<string> CreateOrderAsync()
            => throw new NotImplementedException();

        public Task<PayPalOrderResponse> CreateOrderAsync(
            decimal amount)
            => throw new NotImplementedException();

        public Task<string> GetOrderAsync(string orderId)
            => throw new NotImplementedException();

        public Task<string> CaptureOrderAsync(string orderId)
            => throw new NotImplementedException();

        public Task<PayPalCaptureResponse> CapturePaymentAsync(
            string orderId)
            => throw new NotImplementedException();

        public Task<string> GetCaptureIdAsync(string orderId)
            => throw new NotImplementedException();

        public Task<PayPalRefundResponse> RefundPaymentAsync(
            string captureId, int pledgeId)
            => throw new NotImplementedException();

        public Task<string> RefundCaptureAsync(string captureId)
            => throw new NotImplementedException();
    }
}