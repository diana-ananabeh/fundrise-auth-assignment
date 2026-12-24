
using FluentValidation;
using FundRise.Core.Constants;
using FundRise.Core.DTOs.Campaigns;
using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Core.Exceptions;
using FundRise.Core.Security;
using FundRise.Core.Service;
using FundRise.Core.Validators;
using FundRise.Infra.Data;
using FundRise.Infra.Repository;
using FundRise.Infra.Service;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace FundRise.Tests;

// BONUS-03: approve, reject and cancel of a campaign are written to the audit log.
// Only successful operations are audited.
public class CampaignAuditTests
{
    private const int AdminId = 1;
    private const int OwnerId = 3;
    private const int CampaignId = 7;

    private static AppDbContext CreateDatabase()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        return new AppDbContext(options);
    }

    private static CampaignService CreateService(AppDbContext db)
    {
        return new CampaignService(
            new CampaignRepository(db),
            null!,
            null!,
            new FakeCurrentUser(),
            new FakeNotificationService(),
            null!,
            null!,
            new RejectCampaignRequestValidator(),
            null!,
            new CancelCampaignRequestValidator(),
            new FakeRefundQueue(),
            new AuditLogger(db),
            new FakeAuditTransaction(),
            null!,                                  // followerRepository (INT-04)
            NullLogger<CampaignService>.Instance);
    }

    private static async Task SeedCampaignAsync(AppDbContext db, CampaignStatus status)
    {
        // Seed the related category required by CampaignRepository.GetByIdAsync.
        // The repository includes Category when building CampaignResponse.
        db.Categories.Add(new Category
        {
            Id = 1,
            Name = "Education"
        });

        db.Campaigns.Add(new Campaign
        {
            Id = CampaignId,
            OwnerId = OwnerId,
            CategoryId = 1,
            Title = "Library roof",
            Summary = "Fix the roof",
            Story = "Our library needs a new roof.",
            Goal = 1000m,
            DurationDays = 30,
            Status = status,
            CreatedAt = DateTime.UtcNow
        });

        await db.SaveChangesAsync();
        db.ChangeTracker.Clear();
    }

    // ---------------- Approve ----------------

    [Fact]
    public async Task Approve_PendingCampaign_CreatesAuditLog()
    {
        await using var db = CreateDatabase();
        await SeedCampaignAsync(db, CampaignStatus.PendingReview);
        var service = CreateService(db);

        await service.ApproveAsync(CampaignId);

        db.ChangeTracker.Clear();

        var log = await db.AuditLogs.SingleAsync();

        Assert.Equal(AdminId, log.UserId);
        Assert.Equal("CampaignApproved", log.Action);
        Assert.Equal("Campaign", log.EntityType);
        Assert.Equal(CampaignId, log.EntityId);
        Assert.Contains("Library roof", log.Details);
        Assert.Contains("approved", log.Details);
    }

    [Fact]
    public async Task Approve_LogsTheAdminAndNotTheCampaignOwner()
    {
        await using var db = CreateDatabase();
        await SeedCampaignAsync(db, CampaignStatus.PendingReview);
        var service = CreateService(db);

        await service.ApproveAsync(CampaignId);

        db.ChangeTracker.Clear();

        var log = await db.AuditLogs.SingleAsync();
        Assert.NotEqual(OwnerId, log.UserId);
        Assert.Equal(AdminId, log.UserId);
    }

    [Theory]
    [InlineData(CampaignStatus.Draft)]
    [InlineData(CampaignStatus.Live)]
    [InlineData(CampaignStatus.Rejected)]
    [InlineData(CampaignStatus.Successful)]
    [InlineData(CampaignStatus.Failed)]
    [InlineData(CampaignStatus.Cancelled)]
    public async Task Approve_NotPendingCampaign_DoesNotCreateAuditLog(CampaignStatus status)
    {
        await using var db = CreateDatabase();
        await SeedCampaignAsync(db, status);
        var service = CreateService(db);

        await Assert.ThrowsAsync<BadRequestException>(
            () => service.ApproveAsync(CampaignId));

        Assert.Empty(await db.AuditLogs.ToListAsync());
    }

    [Fact]
    public async Task Approve_UnknownCampaign_DoesNotCreateAuditLog()
    {
        await using var db = CreateDatabase();
        var service = CreateService(db);

        await Assert.ThrowsAsync<NotFoundException>(
            () => service.ApproveAsync(999));

        Assert.Empty(await db.AuditLogs.ToListAsync());
    }

    // ---------------- Reject ----------------

    [Fact]
    public async Task Reject_PendingCampaign_CreatesAuditLogWithReason()
    {
        await using var db = CreateDatabase();
        await SeedCampaignAsync(db, CampaignStatus.PendingReview);
        var service = CreateService(db);

        await service.RejectAsync(
            CampaignId, new RejectCampaignRequest("  Story is too short  "));

        db.ChangeTracker.Clear();

        var log = await db.AuditLogs.SingleAsync();

        Assert.Equal(AdminId, log.UserId);
        Assert.Equal("CampaignRejected", log.Action);
        Assert.Equal("Campaign", log.EntityType);
        Assert.Equal(CampaignId, log.EntityId);
        Assert.Contains("Library roof", log.Details);
        Assert.Contains("Reason: Story is too short", log.Details);
    }

    [Theory]
    [InlineData(CampaignStatus.Draft)]
    [InlineData(CampaignStatus.Live)]
    [InlineData(CampaignStatus.Rejected)]
    [InlineData(CampaignStatus.Successful)]
    [InlineData(CampaignStatus.Failed)]
    [InlineData(CampaignStatus.Cancelled)]
    public async Task Reject_NotPendingCampaign_DoesNotCreateAuditLog(CampaignStatus status)
    {
        await using var db = CreateDatabase();
        await SeedCampaignAsync(db, status);
        var service = CreateService(db);

        await Assert.ThrowsAsync<BadRequestException>(
            () => service.RejectAsync(
                CampaignId,
                new RejectCampaignRequest("Not good enough")));

        Assert.Empty(await db.AuditLogs.ToListAsync());
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public async Task Reject_WithoutReason_DoesNotCreateAuditLog(string? reason)
    {
        await using var db = CreateDatabase();
        await SeedCampaignAsync(db, CampaignStatus.PendingReview);
        var service = CreateService(db);

        await Assert.ThrowsAsync<ValidationException>(
            () => service.RejectAsync(
                CampaignId,
                new RejectCampaignRequest(reason!)));

        Assert.Empty(await db.AuditLogs.ToListAsync());
    }

    [Fact]
    public async Task Reject_UnknownCampaign_DoesNotCreateAuditLog()
    {
        await using var db = CreateDatabase();
        var service = CreateService(db);

        await Assert.ThrowsAsync<NotFoundException>(
            () => service.RejectAsync(
                999,
                new RejectCampaignRequest("Not good enough")));

        Assert.Empty(await db.AuditLogs.ToListAsync());
    }

    // ---------------- Cancel ----------------

    [Fact]
    public async Task Cancel_LiveCampaign_CreatesAuditLogWithReason()
    {
        await using var db = CreateDatabase();
        await SeedCampaignAsync(db, CampaignStatus.Live);
        var service = CreateService(db);

        await service.CancelAsync(
            CampaignId, new CancelCampaignRequest("  Fraud report  "));

        db.ChangeTracker.Clear();

        var log = await db.AuditLogs.SingleAsync();

        Assert.Equal(AdminId, log.UserId);
        Assert.Equal("CampaignCancelled", log.Action);
        Assert.Equal("Campaign", log.EntityType);
        Assert.Equal(CampaignId, log.EntityId);
        Assert.Contains("Library roof", log.Details);
        Assert.Contains("Reason: Fraud report", log.Details);
    }

    [Theory]
    [InlineData(CampaignStatus.Draft)]
    [InlineData(CampaignStatus.PendingReview)]
    [InlineData(CampaignStatus.Rejected)]
    [InlineData(CampaignStatus.Successful)]
    [InlineData(CampaignStatus.Failed)]
    [InlineData(CampaignStatus.Cancelled)]
    public async Task Cancel_NotLiveCampaign_DoesNotCreateAuditLog(CampaignStatus status)
    {
        await using var db = CreateDatabase();
        await SeedCampaignAsync(db, status);
        var service = CreateService(db);

        await Assert.ThrowsAsync<BadRequestException>(
            () => service.CancelAsync(
                CampaignId,
                new CancelCampaignRequest("Fraud report")));

        Assert.Empty(await db.AuditLogs.ToListAsync());
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public async Task Cancel_WithoutReason_DoesNotCreateAuditLog(string? reason)
    {
        await using var db = CreateDatabase();
        await SeedCampaignAsync(db, CampaignStatus.Live);
        var service = CreateService(db);

        await Assert.ThrowsAsync<ValidationException>(
            () => service.CancelAsync(
                CampaignId,
                new CancelCampaignRequest(reason!)));

        Assert.Empty(await db.AuditLogs.ToListAsync());
    }

    [Fact]
    public async Task Cancel_UnknownCampaign_DoesNotCreateAuditLog()
    {
        await using var db = CreateDatabase();
        var service = CreateService(db);

        await Assert.ThrowsAsync<NotFoundException>(
            () => service.CancelAsync(
                999,
                new CancelCampaignRequest("Fraud report")));

        Assert.Empty(await db.AuditLogs.ToListAsync());
    }

    [Fact]
    public async Task Cancel_WhenQueueingRefundsFails_StillKeepsTheAuditLog()
    {
        // The campaign is already Cancelled and committed when the refund queue fails,
        // so the cancellation really happened and must stay in the audit log.
        await using var db = CreateDatabase();
        await SeedCampaignAsync(db, CampaignStatus.Live);

        var service = new CampaignService(
            new CampaignRepository(db),
            null!, null!,
            new FakeCurrentUser(),
            new FakeNotificationService(),
            null!, null!,
            new RejectCampaignRequestValidator(),
            null!,
            new CancelCampaignRequestValidator(),
            new ThrowingRefundQueue(),
            new AuditLogger(db),
            new FakeAuditTransaction(),
            null!,                                  // followerRepository (INT-04)
            NullLogger<CampaignService>.Instance);

        await Assert.ThrowsAsync<ExternalServiceException>(
            () => service.CancelAsync(
                CampaignId,
                new CancelCampaignRequest("Fraud report")));

        db.ChangeTracker.Clear();

        var campaign = await db.Campaigns.SingleAsync();
        var log = await db.AuditLogs.SingleAsync();

        Assert.Equal(CampaignStatus.Cancelled, campaign.Status);
        Assert.Equal("CampaignCancelled", log.Action);
        Assert.Equal(CampaignId, log.EntityId);
    }

    // ---------------- Several actions ----------------

    [Fact]
    public async Task EachSuccessfulAction_CreatesExactlyOneAuditLog()
    {
        await using var db = CreateDatabase();
        await SeedCampaignAsync(db, CampaignStatus.PendingReview);
        var service = CreateService(db);

        await service.ApproveAsync(CampaignId);
        await service.CancelAsync(
            CampaignId,
            new CancelCampaignRequest("Fraud report"));

        db.ChangeTracker.Clear();

        var actions = await db.AuditLogs
            .OrderBy(a => a.Id)
            .Select(a => a.Action)
            .ToListAsync();

        Assert.Equal(
            new[] { "CampaignApproved", "CampaignCancelled" },
            actions);
    }

    // ---------------- Fakes ----------------

    private sealed class FakeCurrentUser : ICurrentUser
    {
        public int Id => AdminId;
        public string Email => "admin@example.com";
        public string Role => Roles.Admin;
        public bool IsAuthenticated => true;

        public bool IsInRole(string role) => Role == role;
    }

    private sealed class FakeNotificationService : INotificationService
    {
        public Task NotifyAsync(
            int userId,
            string title,
            string message,
            string? link = null,
            CancellationToken cancellationToken = default)
            => Task.CompletedTask;

        public Task NotifyManyAsync(
            IEnumerable<int> userIds,
            string title,
            string message,
            string? link = null,
            CancellationToken cancellationToken = default)
            => Task.CompletedTask;

        public Task NotifyAdminsAsync(
            string title,
            string message,
            string? link = null,
            CancellationToken cancellationToken = default)
            => Task.CompletedTask;
    }

    private sealed class FakeRefundQueue : IRefundQueue
    {
        public Task EnqueueCampaignRefundsAsync(
            int campaignId,
            CancellationToken cancellationToken = default)
            => Task.CompletedTask;
    }

    private sealed class ThrowingRefundQueue : IRefundQueue
    {
        public Task EnqueueCampaignRefundsAsync(
            int campaignId,
            CancellationToken cancellationToken = default)
            => throw new InvalidOperationException("Hangfire storage is down.");
    }
}
