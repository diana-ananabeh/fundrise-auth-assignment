using FluentValidation;
using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Campaigns;
using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Core.Exceptions;
using FundRise.Core.Repository;
using FundRise.Core.Constants;
using FundRise.Core.Security;
using FundRise.Core.Service;
using FundRise.Core.Validators;
using FundRise.Infra.Service;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace FundRise.Tests;

// FR-22: the "log" list records the ORDER of side effects: saved, notified, queued.
public class CampaignServiceCancelTests
{
    private sealed class FakeCampaignRepository(Campaign? campaign, List<string> log)
    : ICampaignRepository
    {
        public Task<Campaign?> GetByIdAsync(int id) => Task.FromResult(campaign);

        public Task<(int OwnerId, CampaignStatus Status)?> GetOwnerAndStatusAsync(int id)
            => throw new NotSupportedException();

        public Task<CampaignDetailsResponse?> GetDetailsAsync(int id, int maxUpdates)
            => throw new NotSupportedException();

        public Task UpdateAsync(Campaign entity)
        {
            log.Add("saved");
            return Task.CompletedTask;
        }

        public Task<PagedResult<CampaignResponse>> GetPendingReviewAsync(int page, int pageSize)
            => throw new NotSupportedException();

        public Task<PagedResult<CampaignListItemResponse>> GetPublicPagedAsync(
            int page, int pageSize, CampaignListRequest request)
            => throw new NotSupportedException();

        public Task<PagedResult<CampaignResponse>> GetPagedByOwnerIdAsync(
            int ownerId, int page, int pageSize)
            => throw new NotSupportedException();

        public Task AddAsync(Campaign entity) => throw new NotSupportedException();
    }


    private sealed class FakeNotificationService(List<string> log) : INotificationService
    {
        public Task NotifyAsync(int userId, string title, string message, string? link = null,
            CancellationToken cancellationToken = default)
        {
            log.Add("notified");
            return Task.CompletedTask;
        }

        public Task NotifyManyAsync(IEnumerable<int> userIds, string title, string message,
            string? link = null, CancellationToken cancellationToken = default)
        {
            log.Add("notified-many");
            return Task.CompletedTask;
        }

        public Task NotifyAdminsAsync(string title, string message, string? link = null,
            CancellationToken cancellationToken = default)
        {
            log.Add("notified-admins");
            return Task.CompletedTask;
        }
    }

    private sealed class FakeRefundQueue(List<string> log) : IRefundQueue
    {
        public Task EnqueueCampaignRefundsAsync(
            int campaignId, CancellationToken cancellationToken = default)
        {
            log.Add($"queued:{campaignId}");
            return Task.CompletedTask;
        }
    }

    private sealed class ThrowingRefundQueue : IRefundQueue
    {
        public Task EnqueueCampaignRefundsAsync(
            int campaignId, CancellationToken cancellationToken = default)
            => throw new InvalidOperationException("Hangfire storage is down.");
    }

    private sealed class FakeCurrentUser : ICurrentUser
    {
        public int Id => 1;
        public string Email => "admin@example.com";
        public string Role => Roles.Admin;
        public bool IsAuthenticated => true;
        public bool IsInRole(string role) => Role == role;
    }

    private sealed class NoOpAuditLogger : IAuditLogger
    {
        public Task LogAsync(int? userId, string action, string entityType, int? entityId = null,
            string? details = null, CancellationToken cancellationToken = default)
            => Task.CompletedTask;
    }

    private static (CampaignService Service, List<string> Log) Build(
        Campaign? campaign, IRefundQueue? refundQueue = null)
    {
        var log = new List<string>();

        var service = new CampaignService(
            new FakeCampaignRepository(campaign, log),
            null!,                                  // categoryRepository (not used by cancel)
            null!,                                  // rewardTierRepository
            new FakeCurrentUser(),                  // currentUser (the admin who cancels)
            new FakeNotificationService(log),
            null!,                                  // createValidator
            null!,                                  // updateValidator
            null!,                                  // rejectValidator
            null!,                                  // listValidator (FR-11)
            new CancelCampaignRequestValidator(),
            refundQueue ?? new FakeRefundQueue(log),
            new NoOpAuditLogger(),
            new FakeAuditTransaction(),
            null!,                                  // followerRepository (INT-04; not used by cancel)
            NullLogger<CampaignService>.Instance);

        return (service, log);
    }


    private static Campaign LiveCampaign(int id = 7) => new()
    {
        Id = id,
        OwnerId = 3,
        Title = "Library roof",
        Status = CampaignStatus.Live,
        LaunchedAt = DateTime.UtcNow.AddDays(-5),
        EndDate = DateTime.UtcNow.AddDays(25)
    };

    [Fact]
    public async Task Cancel_LiveCampaign_SetsStatusReasonAndClosedAt()
    {
        var campaign = LiveCampaign();
        var (service, _) = Build(campaign);

        var response = await service.CancelAsync(
            campaign.Id, new CancelCampaignRequest("  Fraud report  "));

        Assert.Equal(CampaignStatus.Cancelled, response.Status);
        Assert.Equal(CampaignStatus.Cancelled, campaign.Status);
        Assert.Equal("Fraud report", campaign.DecisionReason);
        Assert.NotNull(campaign.ClosedAt);
    }

    [Fact]
    public async Task Cancel_LiveCampaign_SavesFirst_ThenNotifies_ThenQueuesRefunds()
    {
        var campaign = LiveCampaign(id: 7);
        var (service, log) = Build(campaign);

        await service.CancelAsync(campaign.Id, new CancelCampaignRequest("Fraud report"));

        Assert.Equal(new[] { "saved", "notified", "queued:7" }, log);
    }

    [Theory]
    [InlineData(CampaignStatus.Draft)]
    [InlineData(CampaignStatus.PendingReview)]
    [InlineData(CampaignStatus.Rejected)]
    [InlineData(CampaignStatus.Successful)]
    [InlineData(CampaignStatus.Failed)]
    [InlineData(CampaignStatus.Cancelled)]
    public async Task Cancel_NonLiveCampaign_Throws400_AndChangesNothing(CampaignStatus status)
    {
        var campaign = LiveCampaign();
        campaign.Status = status;
        var (service, log) = Build(campaign);

        await Assert.ThrowsAsync<BadRequestException>(
            () => service.CancelAsync(campaign.Id, new CancelCampaignRequest("Fraud report")));

        Assert.Equal(status, campaign.Status);
        Assert.Empty(log);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public async Task Cancel_WithoutReason_ThrowsValidationError_AndChangesNothing(string? reason)
    {
        var campaign = LiveCampaign();
        var (service, log) = Build(campaign);

        await Assert.ThrowsAsync<ValidationException>(
            () => service.CancelAsync(campaign.Id, new CancelCampaignRequest(reason!)));

        Assert.Equal(CampaignStatus.Live, campaign.Status);
        Assert.Empty(log);
    }

    [Fact]
    public async Task Cancel_UnknownCampaign_Throws404()
    {
        var (service, log) = Build(campaign: null);

        await Assert.ThrowsAsync<NotFoundException>(
            () => service.CancelAsync(99, new CancelCampaignRequest("Fraud report")));

        Assert.Empty(log);
    }

    [Fact]
    public async Task Cancel_WhenQueueingRefundsFails_KeepsCancelled_AndThrowsClearExternalError()
    {
        var campaign = LiveCampaign(id: 7);
        var (service, log) = Build(campaign, new ThrowingRefundQueue());

        var exception = await Assert.ThrowsAsync<ExternalServiceException>(
            () => service.CancelAsync(campaign.Id, new CancelCampaignRequest("Fraud report")));

        // The status was already saved and stays Cancelled; the admin is told what to do next
        Assert.Equal(CampaignStatus.Cancelled, campaign.Status);
        Assert.Equal(new[] { "saved", "notified" }, log);
        Assert.Contains("7", exception.Message);
        Assert.Contains("refunds could not be queued", exception.Message);
        Assert.Equal("CAMPAIGN_CANCELLED_REFUND_QUEUE_FAILED", exception.Code);
    }
}
