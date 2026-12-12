using FundRise.Core.Constants;
using FundRise.Core.DTOs.CampaignUpdates;
using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Core.Exceptions;
using FundRise.Core.Security;
using FundRise.Core.Service;
using FundRise.Core.Validators;
using FundRise.Infra.Data;
using FundRise.Infra.Email;
using FundRise.Infra.Repository;
using FundRise.Infra.Service;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Xunit;

namespace FundRise.Tests;

// INT-05 against a real PostgreSQL database (set FUNDRISE_TEST_POSTGRES to run).
// Real repositories and the real NotificationService: the Link column is read back from the table.
public class CampaignUpdatePostgresTests
{
    private const int AdminId = 1;
    private const int OwnerId = 3;
    private const int StrangerId = 4;
    private const int FollowerId = 5;
    private const int CategoryId = 1;
    private const int CampaignId = 7;

    private static readonly CreateCampaignUpdateRequest ValidRequest =
        new("Roof is done", "We finished the roof today.", null);

    [PostgresFact]
    public async Task Get_updates_of_cancelled_campaign_follows_visibility_rules()
    {
        await using var database = await PostgresTestDatabase.CreateAsync();
        await SeedAsync(database, CampaignStatus.Cancelled);

        await using var db = database.CreateContext();

        // Anonymous visitor: 401
        await Assert.ThrowsAsync<UnauthorizedException>(
            () => CreateUpdateService(db, null, "").GetByCampaignIdAsync(CampaignId, 1, 10));

        // Logged-in user unrelated to the campaign: 403
        await Assert.ThrowsAsync<ForbiddenException>(
            () => CreateUpdateService(db, StrangerId, Roles.Backer).GetByCampaignIdAsync(CampaignId, 1, 10));

        // Owner: sees the updates
        var asOwner = await CreateUpdateService(db, OwnerId, Roles.CampaignOwner)
            .GetByCampaignIdAsync(CampaignId, 1, 10);
        Assert.Equal(1, asOwner.TotalCount);

        // Admin: sees the updates
        var asAdmin = await CreateUpdateService(db, AdminId, Roles.Admin)
            .GetByCampaignIdAsync(CampaignId, 1, 10);
        Assert.Equal(1, asAdmin.TotalCount);
    }

    [PostgresFact]
    public async Task Post_update_on_cancelled_campaign_is_blocked_and_saves_nothing()
    {
        await using var database = await PostgresTestDatabase.CreateAsync();
        await SeedAsync(database, CampaignStatus.Cancelled);

        await using (var db = database.CreateContext())
        {
            await Assert.ThrowsAsync<BadRequestException>(
                () => CreateUpdateService(db, OwnerId, Roles.CampaignOwner)
                    .CreateAsync(CampaignId, ValidRequest));
        }

        await using var verificationDb = database.CreateContext();
        Assert.Equal(1, await verificationDb.CampaignUpdates.CountAsync());   // only the seeded one
        Assert.Equal(0, await verificationDb.Notifications.CountAsync());
    }

    [PostgresFact]
    public async Task Post_update_on_live_campaign_stores_the_campaign_route_in_the_notification()
    {
        await using var database = await PostgresTestDatabase.CreateAsync();
        await SeedAsync(database, CampaignStatus.Live);

        await using (var db = database.CreateContext())
        {
            await CreateUpdateService(db, OwnerId, Roles.CampaignOwner)
                .CreateAsync(CampaignId, ValidRequest);
        }

        await using var verificationDb = database.CreateContext();
        var notification = await verificationDb.Notifications
            .AsNoTracking()
            .SingleAsync(n => n.UserId == FollowerId);

        Assert.Equal("/campaigns/7", notification.Link);
    }

    [PostgresFact]
    public async Task Submit_stores_the_admin_review_route_in_the_admin_notification()
    {
        await using var database = await PostgresTestDatabase.CreateAsync();
        await SeedAsync(database, CampaignStatus.Draft);

        await using (var db = database.CreateContext())
        {
            await CreateCampaignService(db, OwnerId, Roles.CampaignOwner).SubmitAsync(CampaignId);
        }

        await using var verificationDb = database.CreateContext();
        var notification = await verificationDb.Notifications
            .AsNoTracking()
            .SingleAsync(n => n.UserId == AdminId);

        Assert.Equal("/admin/campaigns/7/review", notification.Link);
    }

    // ---- helpers ----

    private static NotificationService CreateNotificationService(AppDbContext db, ICurrentUser user)
        => new(
            new EfNotificationRepository(db),
            user,
            new NoOpEmailSender(),
            Options.Create(new SmtpSettings()),          // Host is empty: emails are skipped
            NullLogger<NotificationService>.Instance);

    private static CampaignUpdateService CreateUpdateService(AppDbContext db, int? userId, string role)
    {
        var user = new TestCurrentUser(userId, role);
        return new CampaignUpdateService(
            new EfCampaignUpdateRepository(db),
            user,
            new CreateCampaignUpdateValidator(),
            CreateNotificationService(db, user),
            NullLogger<CampaignUpdateService>.Instance);
    }

    private static CampaignService CreateCampaignService(AppDbContext db, int userId, string role)
    {
        var user = new TestCurrentUser(userId, role);
        return new CampaignService(
            new CampaignRepository(db),
            null!,
            new RewardTierRepository(db),
            user,
            CreateNotificationService(db, user),
            null!,
            null!,
            new RejectCampaignRequestValidator(),
            null!,
            new CancelCampaignRequestValidator(),
            new NoOpRefundQueue(),
            new AuditLogger(db),
            new AuditTransaction(db),
            null!,
            NullLogger<CampaignService>.Instance);
    }

    private static async Task SeedAsync(PostgresTestDatabase database, CampaignStatus status)
    {
        await using var db = database.CreateContext();

        db.Roles.AddRange(
            new Role { Id = AdminId, Name = Roles.Admin },
            new Role { Id = OwnerId, Name = Roles.CampaignOwner },
            new Role { Id = StrangerId, Name = Roles.Backer });

        db.Users.AddRange(
            new User { Id = AdminId, FullName = "Test Admin", Email = "admin@test.com", PasswordHash = "h", RoleId = AdminId },
            new User { Id = OwnerId, FullName = "Test Owner", Email = "owner@test.com", PasswordHash = "h", RoleId = OwnerId },
            new User { Id = StrangerId, FullName = "Stranger", Email = "stranger@test.com", PasswordHash = "h", RoleId = StrangerId },
            new User { Id = FollowerId, FullName = "Follower", Email = "follower@test.com", PasswordHash = "h", RoleId = StrangerId });

        db.Categories.Add(new Category { Id = CategoryId, Name = "Education" });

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
            Status = status,
            CreatedAt = DateTime.UtcNow
        });

        db.RewardTiers.Add(new RewardTier
        {
            CampaignId = CampaignId,
            Title = "Thank you",
            Description = "A thank-you card",
            MinAmount = 10m
        });

        db.CampaignUpdates.Add(new CampaignUpdate
        {
            CampaignId = CampaignId,
            Title = "Seeded update",
            Text = "Already posted.",
            CreatedAt = DateTime.UtcNow
        });

        db.CampaignFollowers.Add(new CampaignFollower
        {
            CampaignId = CampaignId,
            UserId = FollowerId,
            FollowedAt = DateTime.UtcNow
        });

        await db.SaveChangesAsync();
    }

    // userId == null means a visitor without a token.
    private sealed class TestCurrentUser(int? id, string role) : ICurrentUser
    {
        public bool IsAuthenticated => id is not null;
        public int Id => id ?? throw new UnauthorizedException("You must be logged in.");
        public string Email => "user@test.com";
        public string Role => role;
        public bool IsInRole(string r) => id is not null && role == r;
    }

    private sealed class NoOpEmailSender : IEmailSender
    {
        public Task SendAsync(string toEmail, string subject, string htmlBody,
            CancellationToken cancellationToken = default) => Task.CompletedTask;
    }

    private sealed class NoOpRefundQueue : IRefundQueue
    {
        public Task EnqueueCampaignRefundsAsync(int campaignId, CancellationToken cancellationToken = default)
            => Task.CompletedTask;
    }
}
