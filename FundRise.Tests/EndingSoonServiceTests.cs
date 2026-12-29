using FundRise.Core.Constants;
using FundRise.Core.DTOs.Social;
using FundRise.Core.Repository;
using FundRise.Core.Service;
using FundRise.Infra.Service;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace FundRise.Tests;

// JOB-02: ending-soon notifications
public class EndingSoonServiceTests
{
    private sealed class FakeEndingSoonRepository(
        List<EndingSoonCampaignDto> campaigns,
        Dictionary<int, List<int>> followers,
        bool throwOnFollowers = false) : IEndingSoonRepository
    {
        public DateTime? FromUtc { get; private set; }
        public DateTime? ToUtc { get; private set; }

        public Task<List<EndingSoonCampaignDto>> GetLiveCampaignsEndingWithinAsync(
            DateTime fromUtc, DateTime toUtc, CancellationToken ct = default)
        {
            FromUtc = fromUtc;
            ToUtc = toUtc;
            return Task.FromResult(campaigns);
        }

        public Task<Dictionary<int, List<int>>> GetFollowerIdsByCampaignAsync(
            IEnumerable<int> campaignIds, CancellationToken ct = default)
        {
            if (throwOnFollowers)
                throw new InvalidOperationException("db down");
            return Task.FromResult(followers);
        }
    }

    private sealed class FakeNotificationService(string? throwForLink = null) : INotificationService
    {
        public List<(List<int> UserIds, string Title, string? Link)> Calls { get; } = [];

        public Task NotifyAsync(int userId, string title, string message, string? link = null,
            CancellationToken cancellationToken = default) => throw new NotSupportedException();

        public Task NotifyManyAsync(IEnumerable<int> userIds, string title, string message,
            string? link = null, CancellationToken cancellationToken = default)
        {
            if (link == throwForLink && link is not null)
                throw new InvalidOperationException("smtp down");

            Calls.Add((userIds.ToList(), title, link));
            return Task.CompletedTask;
        }

        public Task NotifyAdminsAsync(string title, string message, string? link = null,
            CancellationToken cancellationToken = default) => throw new NotSupportedException();
    }

    private static EndingSoonService CreateService(
        IEndingSoonRepository repository, INotificationService notifications)
        => new(repository, notifications, NullLogger<EndingSoonService>.Instance);

    private static EndingSoonCampaignDto Campaign(int id, string title = "Test") =>
        new(id, title, DateTime.UtcNow.AddHours(36));

    [Fact]
    public async Task Notifies_followers_of_a_campaign_in_the_window()
    {
        var repo = new FakeEndingSoonRepository(
            [Campaign(1, "Clean Park")],
            new() { [1] = [10, 11] });
        var notifications = new FakeNotificationService();

        await CreateService(repo, notifications).NotifyFollowersOfEndingCampaignsAsync();

        var call = Assert.Single(notifications.Calls);
        Assert.Equal([10, 11], call.UserIds);
        Assert.Equal("Ending soon: Clean Park", call.Title);
        Assert.Equal("/campaigns/1", call.Link);
    }

    [Fact]
    public async Task Does_not_notify_when_the_campaign_has_no_followers()
    {
        var repo = new FakeEndingSoonRepository([Campaign(1)], new());
        var notifications = new FakeNotificationService();

        await CreateService(repo, notifications).NotifyFollowersOfEndingCampaignsAsync();

        Assert.Empty(notifications.Calls);
    }

    [Fact]
    public async Task Asks_the_repository_for_the_24_to_48_hour_window()
    {
        var repo = new FakeEndingSoonRepository([], new());
        var before = DateTime.UtcNow;

        await CreateService(repo, new FakeNotificationService())
            .NotifyFollowersOfEndingCampaignsAsync();

        var after = DateTime.UtcNow;
        Assert.InRange(repo.FromUtc!.Value,
            before.AddHours(CampaignListRules.EndingSoonNotifyFromHours),
            after.AddHours(CampaignListRules.EndingSoonNotifyFromHours));
        Assert.InRange(repo.ToUtc!.Value,
            before.AddHours(CampaignListRules.EndingSoonHours),
            after.AddHours(CampaignListRules.EndingSoonHours));
    }

    [Fact]
    public async Task Throws_when_followers_cannot_be_loaded()
    {
        var repo = new FakeEndingSoonRepository([Campaign(1)], new(), throwOnFollowers: true);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            CreateService(repo, new FakeNotificationService())
                .NotifyFollowersOfEndingCampaignsAsync());
    }

    [Fact]
    public async Task One_failing_campaign_does_not_stop_the_others_but_the_job_fails()
    {
        var repo = new FakeEndingSoonRepository(
            [Campaign(1), Campaign(2)],
            new() { [1] = [10], [2] = [20] });
        var notifications = new FakeNotificationService(throwForLink: "/campaigns/1");

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            CreateService(repo, notifications).NotifyFollowersOfEndingCampaignsAsync());

        var call = Assert.Single(notifications.Calls);
        Assert.Equal("/campaigns/2", call.Link);
    }
}