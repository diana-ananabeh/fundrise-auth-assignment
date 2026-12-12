using FundRise.Core.Constants;
using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Campaigns;
using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Core.Service;
using FundRise.Core.Validators;
using FundRise.Infra.Service;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace FundRise.Tests;

// INT-05: the exact route stored in every notification created by CampaignService.
public class CampaignServiceNotificationLinkTests
{
    private const int CampaignId = 7;
    private const int OwnerId = 3;
    private const int AdminId = 1;

    private sealed class FakeCampaignRepository(Campaign campaign) : ICampaignRepository
    {
        public Task<Campaign?> GetByIdAsync(int id) => Task.FromResult<Campaign?>(campaign);
        public Task UpdateAsync(Campaign entity) => Task.CompletedTask;

        public Task<(int OwnerId, CampaignStatus Status)?> GetOwnerAndStatusAsync(int id)
            => throw new NotSupportedException();
        public Task<CampaignDetailsResponse?> GetDetailsAsync(int id, int maxUpdates)
            => throw new NotSupportedException();
        public Task<PagedResult<CampaignResponse>> GetPendingReviewAsync(int page, int pageSize)
            => throw new NotSupportedException();
        public Task<PagedResult<CampaignListItemResponse>> GetPublicPagedAsync(
            int page, int pageSize, CampaignListRequest request) => throw new NotSupportedException();
        public Task<PagedResult<CampaignResponse>> GetPagedByOwnerIdAsync(
            int ownerId, int page, int pageSize) => throw new NotSupportedException();
        public Task AddAsync(Campaign entity) => throw new NotSupportedException();
    }

    private sealed class FakeRewardTierRepository : IRewardTierRepository
    {
        public Task<bool> AnyByCampaignIdAsync(int campaignId) => Task.FromResult(true);
        public Task AddAsync(RewardTier rewardTier) => throw new NotSupportedException();
        public Task<List<RewardTier>> GetByCampaignIdAsync(int campaignId) => throw new NotSupportedException();
        public Task<RewardTier?> GetByIdAsync(int campaignId, int rewardTierId) => throw new NotSupportedException();
        public Task UpdateAsync(RewardTier rewardTier) => throw new NotSupportedException();
        public Task DeleteAsync(RewardTier rewardTier) => throw new NotSupportedException();
    }

    private sealed class RecordingNotificationService : INotificationService
    {
        public List<(string Kind, string? Link)> Calls { get; } = [];

        public Task NotifyAsync(int userId, string title, string message, string? link = null,
            CancellationToken cancellationToken = default)
        {
            Calls.Add(("user", link));
            return Task.CompletedTask;
        }

        public Task NotifyManyAsync(IEnumerable<int> userIds, string title, string message,
            string? link = null, CancellationToken cancellationToken = default)
        {
            Calls.Add(("many", link));
            return Task.CompletedTask;
        }

        public Task NotifyAdminsAsync(string title, string message, string? link = null,
            CancellationToken cancellationToken = default)
        {
            Calls.Add(("admins", link));
            return Task.CompletedTask;
        }
    }

    private sealed class NoOpRefundQueue : IRefundQueue
    {
        public Task EnqueueCampaignRefundsAsync(int campaignId, CancellationToken cancellationToken = default)
            => Task.CompletedTask;
    }

    private sealed class NoOpAuditLogger : IAuditLogger
    {
        public Task LogAsync(int? userId, string action, string entityType, int? entityId = null,
            string? details = null, CancellationToken cancellationToken = default)
            => Task.CompletedTask;
    }

    private sealed class FakeCurrentUser(int id, string role) : ICurrentUser
    {
        public int Id => id;
        public string Email => "user@test.com";
        public string Role => role;
        public bool IsAuthenticated => true;
        public bool IsInRole(string r) => role == r;
    }

    private static (CampaignService Service, RecordingNotificationService Notifications) Build(
        CampaignStatus status, int actingUserId, string actingRole)
    {
        var campaign = new Campaign
        {
            Id = CampaignId,
            OwnerId = OwnerId,
            Title = "Library roof",
            Status = status,
            DurationDays = 30
        };
        var notifications = new RecordingNotificationService();

        var service = new CampaignService(
            new FakeCampaignRepository(campaign),
            null!,                                      // categoryRepository
            new FakeRewardTierRepository(),
            new FakeCurrentUser(actingUserId, actingRole),
            notifications,
            null!,                                      // createValidator
            null!,                                      // updateValidator
            new RejectCampaignRequestValidator(),
            null!,                                      // listValidator
            new CancelCampaignRequestValidator(),
            new NoOpRefundQueue(),
            new NoOpAuditLogger(),
            new FakeAuditTransaction(),
            null!,                                      // followerRepository
            NullLogger<CampaignService>.Instance);

        return (service, notifications);
    }

    [Fact]
    public async Task Submit_notifies_admins_with_the_admin_review_route()
    {
        var (service, notifications) = Build(CampaignStatus.Draft, OwnerId, Roles.CampaignOwner);

        await service.SubmitAsync(CampaignId);

        var call = Assert.Single(notifications.Calls);
        Assert.Equal("admins", call.Kind);
        Assert.Equal("/admin/campaigns/7/review", call.Link);
    }

    [Fact]
    public async Task Approve_notifies_the_owner_with_the_campaign_route()
    {
        var (service, notifications) = Build(CampaignStatus.PendingReview, AdminId, Roles.Admin);

        await service.ApproveAsync(CampaignId);

        var call = Assert.Single(notifications.Calls);
        Assert.Equal("user", call.Kind);
        Assert.Equal("/campaigns/7", call.Link);
    }

    [Fact]
    public async Task Reject_notifies_the_owner_with_the_campaign_route()
    {
        var (service, notifications) = Build(CampaignStatus.PendingReview, AdminId, Roles.Admin);

        await service.RejectAsync(CampaignId, new RejectCampaignRequest("Not enough detail"));

        var call = Assert.Single(notifications.Calls);
        Assert.Equal("/campaigns/7", call.Link);
    }

    [Fact]
    public async Task Cancel_notifies_the_owner_with_the_campaign_route()
    {
        var (service, notifications) = Build(CampaignStatus.Live, AdminId, Roles.Admin);

        await service.CancelAsync(CampaignId, new CancelCampaignRequest("Policy violation"));

        var call = Assert.Single(notifications.Calls);
        Assert.Equal("/campaigns/7", call.Link);
    }
}
