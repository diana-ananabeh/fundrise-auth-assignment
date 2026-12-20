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
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace FundRise.Tests;

// R1: every CampaignService method that returns a CampaignResponse must give a non-null
// CategoryName. Real repositories on a real PostgreSQL database (set FUNDRISE_TEST_POSTGRES).
// Each test uses a fresh context, like a real request, so the Category is never
// "accidentally" already tracked from the seed.
public class CampaignServiceCategoryNamePostgresTests
{
    private const int AdminRoleId = 1;
    private const int OwnerRoleId = 3;
    private const int AdminId = 1;
    private const int OwnerId = 3;
    private const int EducationId = 1;
    private const int HealthId = 2;
    private const int CampaignId = 7;

    [PostgresFact]
    public async Task GetByIdAsync_ReturnsCategoryName_RaisedAmount_BackersCount_And_PercentFunded()
    {
        await using var database = await PostgresTestDatabase.CreateAsync();
        await SeedAsync(database, CampaignStatus.Draft);

        await using var db = database.CreateContext();
        var response = await CreateService(db, OwnerId, Roles.CampaignOwner).GetByIdAsync(CampaignId);

        Assert.Equal("Education", response.CategoryName);
        Assert.Equal(2_500m, response.RaisedAmount);
        Assert.Equal(17, response.BackersCount);
        Assert.Equal(25.0m, response.PercentFunded);
    }

    [PostgresFact]
    public async Task SubmitAsync_ReturnsCategoryName()
    {
        await using var database = await PostgresTestDatabase.CreateAsync();
        await SeedAsync(database, CampaignStatus.Draft);

        await using var db = database.CreateContext();
        var response = await CreateService(db, OwnerId, Roles.CampaignOwner).SubmitAsync(CampaignId);

        Assert.Equal(CampaignStatus.PendingReview, response.Status);
        Assert.NotNull(response.CategoryName);
        Assert.Equal("Education", response.CategoryName);
    }

    [PostgresFact]
    public async Task ResubmitAsync_ReturnsCategoryName()
    {
        await using var database = await PostgresTestDatabase.CreateAsync();
        await SeedAsync(database, CampaignStatus.Rejected);

        await using var db = database.CreateContext();
        var response = await CreateService(db, OwnerId, Roles.CampaignOwner).ResubmitAsync(CampaignId);

        Assert.Equal(CampaignStatus.PendingReview, response.Status);
        Assert.Equal("Education", response.CategoryName);
    }

    [PostgresFact]
    public async Task ApproveAsync_ReturnsCategoryName()
    {
        await using var database = await PostgresTestDatabase.CreateAsync();
        await SeedAsync(database, CampaignStatus.PendingReview);

        await using var db = database.CreateContext();
        var response = await CreateService(db, AdminId, Roles.Admin).ApproveAsync(CampaignId);

        Assert.Equal(CampaignStatus.Live, response.Status);
        Assert.Equal("Education", response.CategoryName);
    }

    [PostgresFact]
    public async Task RejectAsync_ReturnsCategoryName()
    {
        await using var database = await PostgresTestDatabase.CreateAsync();
        await SeedAsync(database, CampaignStatus.PendingReview);

        await using var db = database.CreateContext();
        var response = await CreateService(db, AdminId, Roles.Admin)
            .RejectAsync(CampaignId, new RejectCampaignRequest("Story needs more detail."));

        Assert.Equal(CampaignStatus.Rejected, response.Status);
        Assert.Equal("Education", response.CategoryName);
    }

    [PostgresFact]
    public async Task CancelAsync_ReturnsCategoryName()
    {
        await using var database = await PostgresTestDatabase.CreateAsync();
        await SeedAsync(database, CampaignStatus.Live);

        await using var db = database.CreateContext();
        var response = await CreateService(db, AdminId, Roles.Admin)
            .CancelAsync(CampaignId, new CancelCampaignRequest("Fraud report"));

        Assert.Equal(CampaignStatus.Cancelled, response.Status);
        Assert.Equal("Education", response.CategoryName);
    }

    [PostgresFact]
    public async Task CreateAsync_ReturnsCategoryName_OfTheChosenCategory()
    {
        await using var database = await PostgresTestDatabase.CreateAsync();
        await SeedAsync(database, CampaignStatus.Draft);

        await using var db = database.CreateContext();
        var response = await CreateService(db, OwnerId, Roles.CampaignOwner).CreateAsync(
            new CreateCampaignRequest(
                "Mobile clinic", "A clinic on wheels", "Long story.", HealthId, 1_000m, 30, null));

        Assert.Equal("Health", response.CategoryName);
        Assert.Equal(0m, response.RaisedAmount);
        Assert.Equal(0, response.BackersCount);
        Assert.Equal(0m, response.PercentFunded);
    }

    [PostgresFact]
    public async Task UpdateAsync_ReturnsTheNewCategoryName_WhenTheCategoryChanges()
    {
        await using var database = await PostgresTestDatabase.CreateAsync();
        await SeedAsync(database, CampaignStatus.Draft);   // starts in Education

        await using (var db = database.CreateContext())
        {
            var response = await CreateService(db, OwnerId, Roles.CampaignOwner).UpdateAsync(
                CampaignId,
                new UpdateCampaignRequest(
                    "Library roof", "Fix the roof", "Our library needs a new roof.",
                    HealthId, 10_000m, 30, null));

            Assert.Equal("Health", response.CategoryName);
        }

        // ... and the change is really saved
        await using var verificationDb = database.CreateContext();
        var reloaded = await CreateService(verificationDb, OwnerId, Roles.CampaignOwner)
            .GetByIdAsync(CampaignId);

        Assert.Equal(HealthId, reloaded.CategoryId);
        Assert.Equal("Health", reloaded.CategoryName);
    }

    // ---- helpers ----

    private static CampaignService CreateService(AppDbContext db, int userId, string role)
        => new(
            new CampaignRepository(db),
            new CategoryRepository(db),
            new RewardTierRepository(db),
            new TestCurrentUser(userId, role),
            new NoOpNotificationService(),
            new CreateCampaignRequestValidator(),
            new UpdateCampaignRequestValidator(),
            new RejectCampaignRequestValidator(),
            null!,                                   // listValidator (not used here)
            new CancelCampaignRequestValidator(),
            new NoOpRefundQueue(),
            new AuditLogger(db),
            new AuditTransaction(db),
            null!,                                   // followerRepository (only GetDetailsAsync)
            NullLogger<CampaignService>.Instance);

    private static async Task SeedAsync(PostgresTestDatabase database, CampaignStatus status)
    {
        await using var db = database.CreateContext();

        db.Roles.AddRange(
            new Role { Id = AdminRoleId, Name = Roles.Admin },
            new Role { Id = OwnerRoleId, Name = Roles.CampaignOwner });

        db.Users.AddRange(
            new User { Id = AdminId, FullName = "Test Admin", Email = "admin@test.com", PasswordHash = "h", RoleId = AdminRoleId },
            new User { Id = OwnerId, FullName = "Test Owner", Email = "owner@test.com", PasswordHash = "h", RoleId = OwnerRoleId });

        db.Categories.AddRange(
            new Category { Id = EducationId, Name = "Education" },
            new Category { Id = HealthId, Name = "Health" });

        db.Campaigns.Add(new Campaign
        {
            Id = CampaignId,
            OwnerId = OwnerId,
            CategoryId = EducationId,
            Title = "Library roof",
            Summary = "Fix the roof",
            Story = "Our library needs a new roof.",
            Goal = 10_000m,
            RaisedAmount = 2_500m,
            BackersCount = 17,
            DurationDays = 30,
            Status = status,
            CreatedAt = DateTime.UtcNow,
            LaunchedAt = status == CampaignStatus.Live ? DateTime.UtcNow.AddDays(-1) : null,
            EndDate = status == CampaignStatus.Live ? DateTime.UtcNow.AddDays(29) : null
        });

        // Submit and resubmit need at least one reward tier (brief section 5.1)
        db.RewardTiers.Add(new RewardTier
        {
            CampaignId = CampaignId,
            Title = "Thank you",
            Description = "A thank-you card",
            MinAmount = 10m
        });

        await db.SaveChangesAsync();
    }

    private sealed class TestCurrentUser(int id, string role) : ICurrentUser
    {
        public bool IsAuthenticated => true;
        public int Id => id;
        public string Email => "user@test.com";
        public string Role => role;
        public bool IsInRole(string r) => role == r;
    }

    private sealed class NoOpNotificationService : INotificationService
    {
        public Task NotifyAsync(int userId, string title, string message, string? link = null,
            CancellationToken cancellationToken = default) => Task.CompletedTask;

        public Task NotifyManyAsync(IEnumerable<int> userIds, string title, string message,
            string? link = null, CancellationToken cancellationToken = default) => Task.CompletedTask;

        public Task NotifyAdminsAsync(string title, string message, string? link = null,
            CancellationToken cancellationToken = default) => Task.CompletedTask;
    }

    private sealed class NoOpRefundQueue : IRefundQueue
    {
        public Task EnqueueCampaignRefundsAsync(int campaignId, CancellationToken cancellationToken = default)
            => Task.CompletedTask;
    }
}
