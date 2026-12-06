
using FundRise.Core.Constants;
using FundRise.Core.DTOs.Campaigns;
using FundRise.Core.Entities;
using FundRise.Core.Enums;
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

public class CampaignAuditRollbackPostgresTests
{
    private const int AdminId = 1;
    private const int OwnerId = 3;
    private const int CategoryId = 1;
    private const int CampaignId = 7;

    [PostgresTheory]
    [InlineData("approve")]
    [InlineData("reject")]
    [InlineData("cancel")]
    public async Task Moderation_WhenAuditSaveFails_RollsBackCampaignAndDoesNotTriggerSideEffects(
        string action)
    {
        await using var database = await PostgresTestDatabase.CreateAsync();

        await SeedAsync(database);

        var notifications = new RecordingNotificationService();
        var refunds = new RecordingRefundQueue();

        await using (var db = database.CreateContext())
        {
            var service = CreateService(
                db,
                actingUserId: 999,
                notifications,
                refunds);

            if (action == "approve")
            {
                await Assert.ThrowsAsync<DbUpdateException>(
                    () => service.ApproveAsync(CampaignId));
            }
            else if (action == "reject")
            {
                await Assert.ThrowsAsync<DbUpdateException>(
                    () => service.RejectAsync(
                        CampaignId,
                        new RejectCampaignRequest("Invalid campaign")));
            }
            else
            {
                await Assert.ThrowsAsync<DbUpdateException>(
                    () => service.CancelAsync(
                        CampaignId,
                        new CancelCampaignRequest("Policy violation")));
            }
        }

        await using (var verificationDb = database.CreateContext())
        {
            var campaign = await verificationDb.Campaigns
                .AsNoTracking()
                .SingleAsync(c => c.Id == CampaignId);

            var auditLogs = await verificationDb.AuditLogs
                .AsNoTracking()
                .ToListAsync();

            var expectedStatus = action == "cancel"
                ? CampaignStatus.Live
                : CampaignStatus.PendingReview;

            Assert.Equal(expectedStatus, campaign.Status);
            Assert.Null(campaign.LaunchedAt);
            Assert.Null(campaign.EndDate);
            Assert.Null(campaign.ClosedAt);
            Assert.Null(campaign.DecisionReason);
            Assert.Empty(auditLogs);
        }

        Assert.Equal(0, notifications.TotalCalls);
        Assert.Equal(0, refunds.CallCount);
    }

    [PostgresFact]
    public async Task Approve_WithValidAdmin_PersistsCampaignAndAuditLog()
    {
        await using var database = await PostgresTestDatabase.CreateAsync();
        await SeedAsync(database);

        await using (var db = database.CreateContext())
        {
            var service = CreateService(
                db,
                AdminId,
                new RecordingNotificationService(),
                new RecordingRefundQueue());

            await service.ApproveAsync(CampaignId);
        }

        await using var verificationDb = database.CreateContext();

        var campaign = await verificationDb.Campaigns
            .AsNoTracking()
            .SingleAsync(c => c.Id == CampaignId);

        var auditLog = await verificationDb.AuditLogs
            .AsNoTracking()
            .SingleAsync();

        Assert.Equal(CampaignStatus.Live, campaign.Status);
        Assert.Equal(AdminId, auditLog.UserId);
        Assert.Equal("CampaignApproved", auditLog.Action);
        Assert.Equal(CampaignId, auditLog.EntityId);
    }

    [PostgresFact]
    public async Task Cancel_WithValidAdmin_PersistsCampaignAndAuditLogAndQueuesRefunds()
    {
        await using var database = await PostgresTestDatabase.CreateAsync();
        await SeedAsync(database);

        var refunds = new RecordingRefundQueue();

        await using (var db = database.CreateContext())
        {
            var service = CreateService(
                db,
                AdminId,
                new RecordingNotificationService(),
                refunds);

            await service.CancelAsync(
                CampaignId,
                new CancelCampaignRequest("Policy violation"));
        }

        await using var verificationDb = database.CreateContext();

        var campaign = await verificationDb.Campaigns
            .AsNoTracking()
            .SingleAsync(c => c.Id == CampaignId);

        var auditLog = await verificationDb.AuditLogs
            .AsNoTracking()
            .SingleAsync();

        Assert.Equal(CampaignStatus.Cancelled, campaign.Status);
        Assert.Equal(AdminId, auditLog.UserId);
        Assert.Equal("CampaignCancelled", auditLog.Action);
        Assert.Equal(CampaignId, auditLog.EntityId);
        Assert.Equal(1, refunds.CallCount);
    }

    private static CampaignService CreateService(
        AppDbContext db,
        int actingUserId,
        RecordingNotificationService notifications,
        RecordingRefundQueue refunds)
    {
        return new CampaignService(
            new CampaignRepository(db),
            null!,
            null!,
            new TestCurrentUser(actingUserId),
            notifications,
            null!,
            null!,
            new RejectCampaignRequestValidator(),
            null!,
            new CancelCampaignRequestValidator(),
            refunds,
            new AuditLogger(db),
            new AuditTransaction(db),
            NullLogger<CampaignService>.Instance);
    }

    private static async Task SeedAsync(PostgresTestDatabase database)
    {
        await using var db = database.CreateContext();

        db.Roles.Add(new Role
        {
            Id = AdminId,
            Name = Roles.Admin
        });

        db.Roles.Add(new Role
        {
            Id = OwnerId,
            Name = Roles.CampaignOwner
        });

        db.Users.Add(new User
        {
            Id = AdminId,
            FullName = "Test Admin",
            Email = "admin@test.com",
            PasswordHash = "test-hash",
            RoleId = AdminId
        });

        db.Users.Add(new User
        {
            Id = OwnerId,
            FullName = "Test Owner",
            Email = "owner@test.com",
            PasswordHash = "test-hash",
            RoleId = OwnerId
        });

        db.Categories.Add(new Category
        {
            Id = CategoryId,
            Name = "Education"
        });

        db.Campaigns.Add(new Campaign
        {
            Id = CampaignId,
            OwnerId = OwnerId,
            CategoryId = CategoryId,
            Title = "Library roof",
            Summary = "Fix the roof",
            Story = "Our library needs a new roof.",
            Goal = 1000m,
            DurationDays = 30,
            Status = CampaignStatus.PendingReview,
            CreatedAt = DateTime.UtcNow
        });

        await db.SaveChangesAsync();

        var campaign = await db.Campaigns.SingleAsync(c => c.Id == CampaignId);
        campaign.Status = CampaignStatus.Live;
        await db.SaveChangesAsync();

        db.ChangeTracker.Clear();

        // The rollback theory needs a PendingReview campaign for approve/reject
        // and a Live campaign for cancel. The test changes it before each action.
    }

    private sealed class TestCurrentUser(int id) : ICurrentUser
    {
        public int Id => id;
        public string Email => "admin@test.com";
        public string Role => Roles.Admin;
        public bool IsAuthenticated => true;

        public bool IsInRole(string role) => role == Roles.Admin;
    }

    private sealed class RecordingNotificationService : INotificationService
    {
        public int TotalCalls { get; private set; }

        public Task NotifyAsync(
            int userId,
            string title,
            string message,
            string? link = null,
            CancellationToken cancellationToken = default)
        {
            TotalCalls++;
            return Task.CompletedTask;
        }

        public Task NotifyManyAsync(
            IEnumerable<int> userIds,
            string title,
            string message,
            string? link = null,
            CancellationToken cancellationToken = default)
        {
            TotalCalls++;
            return Task.CompletedTask;
        }

        public Task NotifyAdminsAsync(
            string title,
            string message,
            string? link = null,
            CancellationToken cancellationToken = default)
        {
            TotalCalls++;
            return Task.CompletedTask;
        }
    }

    private sealed class RecordingRefundQueue : IRefundQueue
    {
        public int CallCount { get; private set; }

        public Task EnqueueCampaignRefundsAsync(
            int campaignId,
            CancellationToken cancellationToken = default)
        {
            CallCount++;
            return Task.CompletedTask;
        }
    }
}

