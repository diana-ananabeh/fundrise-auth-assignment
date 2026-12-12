using FundRise.Core.Constants;
using FundRise.Core.DTOs;
using FundRise.Core.DTOs.CampaignUpdates;
using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Core.Exceptions;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Core.Service;
using FundRise.Core.Validators;
using FundRise.Infra.Service;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace FundRise.Tests;

// INT-05: who can read and post campaign updates, and where the notification points to.
public class CampaignUpdateServiceTests
{
    private const int CampaignId = 7;
    private const int OwnerId = 3;
    private const int StrangerId = 4;
    private const int AdminId = 1;

    private sealed class FakeUpdateRepository(CampaignStatus status) : ICampaignUpdateRepository
    {
        public List<CampaignUpdate> Added { get; } = [];
        public int ListCalls { get; private set; }

        public Task<(int OwnerId, CampaignStatus Status, string Title)?> GetCampaignSummaryAsync(
            int campaignId, CancellationToken ct = default)
        {
            if (campaignId != CampaignId)
                return Task.FromResult<(int OwnerId, CampaignStatus Status, string Title)?>(null);

            return Task.FromResult<(int OwnerId, CampaignStatus Status, string Title)?>(
                (OwnerId, status, "Library roof"));
        }

        public Task AddAsync(CampaignUpdate update, CancellationToken ct = default)
        {
            Added.Add(update);
            return Task.CompletedTask;
        }

        public Task<PagedResult<CampaignUpdateDto>> GetByCampaignIdAsync(
            int campaignId, int page, int pageSize, CancellationToken ct = default)
        {
            ListCalls++;
            return Task.FromResult(new PagedResult<CampaignUpdateDto>([], 0, page, pageSize));
        }

        public Task<List<int>> GetFollowerAndPaidBackerIdsAsync(
            int campaignId, CancellationToken ct = default)
            => Task.FromResult(new List<int> { 10, 11, OwnerId });
    }

    private sealed class RecordingNotificationService : INotificationService
    {
        public List<(List<int> UserIds, string? Link)> Calls { get; } = [];

        public Task NotifyAsync(int userId, string title, string message, string? link = null,
            CancellationToken cancellationToken = default) => throw new NotSupportedException();

        public Task NotifyManyAsync(IEnumerable<int> userIds, string title, string message,
            string? link = null, CancellationToken cancellationToken = default)
        {
            Calls.Add((userIds.ToList(), link));
            return Task.CompletedTask;
        }

        public Task NotifyAdminsAsync(string title, string message, string? link = null,
            CancellationToken cancellationToken = default) => throw new NotSupportedException();
    }

    // id == null means a visitor without a token.
    private sealed class FakeCurrentUser(int? id, string role) : ICurrentUser
    {
        public bool IsAuthenticated => id is not null;
        public int Id => id ?? throw new UnauthorizedException("You must be logged in.");
        public string Email => "user@test.com";
        public string Role => role;
        public bool IsInRole(string r) => id is not null && role == r;
    }

    private static (CampaignUpdateService Service, FakeUpdateRepository Repo, RecordingNotificationService Notifications)
        Build(CampaignStatus status, int? userId, string role)
    {
        var repo = new FakeUpdateRepository(status);
        var notifications = new RecordingNotificationService();
        var service = new CampaignUpdateService(
            repo,
            new FakeCurrentUser(userId, role),
            new CreateCampaignUpdateValidator(),
            notifications,
            NullLogger<CampaignUpdateService>.Instance);
        return (service, repo, notifications);
    }

    private static readonly CreateCampaignUpdateRequest ValidRequest =
        new("Roof is done", "We finished the roof today.", null);

    // ---- GET on a Cancelled campaign ----

    [Fact]
    public async Task Get_cancelled_campaign_as_visitor_throws_Unauthorized()
    {
        var (service, repo, _) = Build(CampaignStatus.Cancelled, null, "");

        await Assert.ThrowsAsync<UnauthorizedException>(
            () => service.GetByCampaignIdAsync(CampaignId, 1, 10));

        Assert.Equal(0, repo.ListCalls);
    }

    [Fact]
    public async Task Get_cancelled_campaign_as_unrelated_user_throws_Forbidden()
    {
        var (service, repo, _) = Build(CampaignStatus.Cancelled, StrangerId, Roles.Backer);

        await Assert.ThrowsAsync<ForbiddenException>(
            () => service.GetByCampaignIdAsync(CampaignId, 1, 10));

        Assert.Equal(0, repo.ListCalls);
    }

    [Fact]
    public async Task Get_cancelled_campaign_as_unrelated_campaign_owner_throws_Forbidden()
    {
        // Having the CampaignOwner role is not enough: it must be THIS campaign's owner.
        var (service, _, _) = Build(CampaignStatus.Cancelled, StrangerId, Roles.CampaignOwner);

        await Assert.ThrowsAsync<ForbiddenException>(
            () => service.GetByCampaignIdAsync(CampaignId, 1, 10));
    }

    [Fact]
    public async Task Get_cancelled_campaign_as_owner_returns_updates()
    {
        var (service, repo, _) = Build(CampaignStatus.Cancelled, OwnerId, Roles.CampaignOwner);

        var result = await service.GetByCampaignIdAsync(CampaignId, 1, 10);

        Assert.NotNull(result);
        Assert.Equal(1, repo.ListCalls);
    }

    [Fact]
    public async Task Get_cancelled_campaign_as_admin_returns_updates()
    {
        var (service, repo, _) = Build(CampaignStatus.Cancelled, AdminId, Roles.Admin);

        var result = await service.GetByCampaignIdAsync(CampaignId, 1, 10);

        Assert.NotNull(result);
        Assert.Equal(1, repo.ListCalls);
    }

    // ---- GET on the other non-public statuses follows the same rule ----

    [Theory]
    [InlineData(CampaignStatus.Draft)]
    [InlineData(CampaignStatus.PendingReview)]
    [InlineData(CampaignStatus.Rejected)]
    [InlineData(CampaignStatus.Cancelled)]
    public async Task Get_non_public_campaign_follows_the_campaign_details_rules(CampaignStatus status)
    {
        var visitor = Build(status, null, "");
        await Assert.ThrowsAsync<UnauthorizedException>(
            () => visitor.Service.GetByCampaignIdAsync(CampaignId, 1, 10));

        var stranger = Build(status, StrangerId, Roles.Backer);
        await Assert.ThrowsAsync<ForbiddenException>(
            () => stranger.Service.GetByCampaignIdAsync(CampaignId, 1, 10));

        var owner = Build(status, OwnerId, Roles.CampaignOwner);
        Assert.NotNull(await owner.Service.GetByCampaignIdAsync(CampaignId, 1, 10));

        var admin = Build(status, AdminId, Roles.Admin);
        Assert.NotNull(await admin.Service.GetByCampaignIdAsync(CampaignId, 1, 10));
    }

    [Theory]
    [InlineData(CampaignStatus.Live)]
    [InlineData(CampaignStatus.Successful)]
    [InlineData(CampaignStatus.Failed)]
    public async Task Get_public_campaign_is_open_to_a_visitor(CampaignStatus status)
    {
        var (service, repo, _) = Build(status, null, "");

        Assert.NotNull(await service.GetByCampaignIdAsync(CampaignId, 1, 10));
        Assert.Equal(1, repo.ListCalls);
    }

    [Fact]
    public async Task Get_unknown_campaign_throws_NotFound()
    {
        var (service, _, _) = Build(CampaignStatus.Live, null, "");

        await Assert.ThrowsAsync<NotFoundException>(
            () => service.GetByCampaignIdAsync(999, 1, 10));
    }

    // ---- POST ----

    [Fact]
    public async Task Post_update_on_cancelled_campaign_is_blocked_and_nothing_is_saved_or_sent()
    {
        var (service, repo, notifications) = Build(CampaignStatus.Cancelled, OwnerId, Roles.CampaignOwner);

        await Assert.ThrowsAsync<BadRequestException>(
            () => service.CreateAsync(CampaignId, ValidRequest));

        Assert.Empty(repo.Added);
        Assert.Empty(notifications.Calls);
    }

    [Theory]
    [InlineData(CampaignStatus.Draft)]
    [InlineData(CampaignStatus.PendingReview)]
    [InlineData(CampaignStatus.Rejected)]
    public async Task Post_update_on_non_public_campaign_is_blocked(CampaignStatus status)
    {
        var (service, repo, _) = Build(status, OwnerId, Roles.CampaignOwner);

        await Assert.ThrowsAsync<BadRequestException>(
            () => service.CreateAsync(CampaignId, ValidRequest));

        Assert.Empty(repo.Added);
    }

    [Fact]
    public async Task Post_update_by_non_owner_throws_Forbidden()
    {
        var (service, repo, _) = Build(CampaignStatus.Live, StrangerId, Roles.CampaignOwner);

        await Assert.ThrowsAsync<ForbiddenException>(
            () => service.CreateAsync(CampaignId, ValidRequest));

        Assert.Empty(repo.Added);
    }

    [Theory]
    [InlineData(CampaignStatus.Live)]
    [InlineData(CampaignStatus.Successful)]
    public async Task Post_update_on_live_or_successful_campaign_notifies_with_the_campaign_route(
        CampaignStatus status)
    {
        var (service, repo, notifications) = Build(status, OwnerId, Roles.CampaignOwner);

        await service.CreateAsync(CampaignId, ValidRequest);

        Assert.Single(repo.Added);

        var call = Assert.Single(notifications.Calls);
        Assert.Equal("/campaigns/7", call.Link);            // exact route, NOT /campaigns/7/updates
        Assert.Equal([10, 11], call.UserIds);               // the owner is filtered out
    }
}
