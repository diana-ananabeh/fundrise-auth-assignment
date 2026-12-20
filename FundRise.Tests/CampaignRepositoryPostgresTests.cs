using FundRise.Core.Constants;
using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Core.Mappings;
using FundRise.Infra.Repository;
using Xunit;

namespace FundRise.Tests;

// Polish-03: CampaignResponse carries RaisedAmount, BackersCount, CategoryName and
// PercentFunded. These tests run the real CampaignRepository against a real PostgreSQL
// database (set FUNDRISE_TEST_POSTGRES to run), so the EF projection is really translated to SQL.
public class CampaignRepositoryPostgresTests
{
    private const int AdminRoleId = 1;
    private const int OwnerRoleId = 3;
    private const int OwnerId = 3;
    private const int OtherOwnerId = 4;
    private const int EducationId = 1;
    private const int HealthId = 2;
    private const int PendingCampaignId = 7;
    private const int LiveCampaignId = 8;
    private const int OtherOwnersCampaignId = 9;

    [PostgresFact]
    public async Task GetPendingReviewAsync_ReturnsCategoryName_Funding_And_PercentFunded()
    {
        await using var database = await PostgresTestDatabase.CreateAsync();
        await SeedAsync(database);

        await using var db = database.CreateContext();
        var page = await new CampaignRepository(db).GetPendingReviewAsync(1, 10);

        // Only the PendingReview campaign is in the review queue
        var item = Assert.Single(page.Items);
        Assert.Equal(1, page.TotalCount);
        Assert.Equal(PendingCampaignId, item.Id);
        Assert.Equal("Education", item.CategoryName);
        Assert.Equal(2_500m, item.RaisedAmount);
        Assert.Equal(17, item.BackersCount);
        Assert.Equal(25.0m, item.PercentFunded);
    }

    [PostgresFact]
    public async Task GetPagedByOwnerIdAsync_GivesEachCampaignItsOwnCategoryName_And_Funding()
    {
        await using var database = await PostgresTestDatabase.CreateAsync();
        await SeedAsync(database);

        await using var db = database.CreateContext();
        var page = await new CampaignRepository(db).GetPagedByOwnerIdAsync(OwnerId, 1, 10);

        // Only this owner's two campaigns. Newest first: the Live one was created later.
        Assert.Equal(2, page.TotalCount);
        Assert.Equal(new[] { LiveCampaignId, PendingCampaignId }, page.Items.Select(i => i.Id));

        var live = page.Items[0];
        Assert.Equal("Health", live.CategoryName);
        Assert.Equal(333m, live.RaisedAmount);
        Assert.Equal(5, live.BackersCount);
        Assert.Equal(33.3m, live.PercentFunded);   // 333 / 1000 * 100, rounded to 1 decimal

        var pending = page.Items[1];
        Assert.Equal("Education", pending.CategoryName);
        Assert.Equal(2_500m, pending.RaisedAmount);
        Assert.Equal(17, pending.BackersCount);
        Assert.Equal(25.0m, pending.PercentFunded);
    }

    // R1: GetByIdAsync must load the Category, because the service maps this entity
    // with ToResponse() for get, submit, approve, reject, cancel and resubmit.
    [PostgresFact]
    public async Task GetByIdAsync_IncludesCategory_SoToResponseHasCategoryName()
    {
        await using var database = await PostgresTestDatabase.CreateAsync();
        await SeedAsync(database);

        // A fresh context, so the Category is NOT already tracked from the seed:
        // the name can only come from the Include in GetByIdAsync.
        await using var db = database.CreateContext();
        var campaign = await new CampaignRepository(db).GetByIdAsync(PendingCampaignId);

        Assert.NotNull(campaign);
        Assert.NotNull(campaign.Category);
        Assert.Equal("Education", campaign.Category.Name);

        var response = campaign.ToResponse();
        Assert.Equal("Education", response.CategoryName);
        Assert.Equal(2_500m, response.RaisedAmount);
        Assert.Equal(17, response.BackersCount);
        Assert.Equal(25.0m, response.PercentFunded);
    }

    [PostgresFact]
    public async Task GetByIdAsync_WhenCampaignDoesNotExist_ReturnsNull()
    {
        await using var database = await PostgresTestDatabase.CreateAsync();
        await SeedAsync(database);

        await using var db = database.CreateContext();

        Assert.Null(await new CampaignRepository(db).GetByIdAsync(999));
    }

    // ---- helpers ----

    private static async Task SeedAsync(PostgresTestDatabase database)
    {
        await using var db = database.CreateContext();

        db.Roles.AddRange(
            new Role { Id = AdminRoleId, Name = Roles.Admin },
            new Role { Id = OwnerRoleId, Name = Roles.CampaignOwner });

        db.Users.AddRange(
            new User { Id = OwnerId, FullName = "Test Owner", Email = "owner@test.com", PasswordHash = "h", RoleId = OwnerRoleId },
            new User { Id = OtherOwnerId, FullName = "Other Owner", Email = "other@test.com", PasswordHash = "h", RoleId = OwnerRoleId });

        db.Categories.AddRange(
            new Category { Id = EducationId, Name = "Education" },
            new Category { Id = HealthId, Name = "Health" });

        db.Campaigns.AddRange(
            // PendingReview: 2500 of 10000 raised by 17 backers = 25.0%
            new Campaign
            {
                Id = PendingCampaignId,
                OwnerId = OwnerId,
                CategoryId = EducationId,
                Title = "Solar for Schools",
                Summary = "Solar panels for rural schools",
                Story = "Long story.",
                Goal = 10_000m,
                RaisedAmount = 2_500m,
                BackersCount = 17,
                DurationDays = 30,
                Status = CampaignStatus.PendingReview,
                CreatedAt = DateTime.UtcNow.AddDays(-5),
                SubmittedAt = DateTime.UtcNow.AddDays(-4)
            },
            // Live, created later: 333 of 1000 raised by 5 backers = 33.3%
            new Campaign
            {
                Id = LiveCampaignId,
                OwnerId = OwnerId,
                CategoryId = HealthId,
                Title = "Mobile clinic",
                Summary = "A clinic on wheels",
                Story = "Long story.",
                Goal = 1_000m,
                RaisedAmount = 333m,
                BackersCount = 5,
                DurationDays = 30,
                Status = CampaignStatus.Live,
                CreatedAt = DateTime.UtcNow.AddDays(-2),
                LaunchedAt = DateTime.UtcNow.AddDays(-1),
                EndDate = DateTime.UtcNow.AddDays(29)
            },
            // Another owner's campaign: must never show in OwnerId's page
            new Campaign
            {
                Id = OtherOwnersCampaignId,
                OwnerId = OtherOwnerId,
                CategoryId = HealthId,
                Title = "Someone else's campaign",
                Summary = "s",
                Story = "s",
                Goal = 500m,
                DurationDays = 30,
                Status = CampaignStatus.Draft,
                CreatedAt = DateTime.UtcNow.AddDays(-1)
            });

        await db.SaveChangesAsync();
    }
}
