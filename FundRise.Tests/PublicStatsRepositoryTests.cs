using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Infra.Data;
using FundRise.Infra.Repository;
using FundRise.Infra.Service;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace FundRise.Tests;

// POLISH-02 against a real PostgreSQL database (set FUNDRISE_TEST_POSTGRES to run).
public class PublicStatsRepositoryTests
{
    private const int OwnerId = 1;
    private const int BackerAId = 2;
    private const int BackerBId = 3;
    private const int CategoryId = 1;

    [PostgresFact]
    public async Task GetPublicStats_ExcludesDraft_CountsOnlyPaid_AndRoundsAverage()
    {
        await using var database = await PostgresTestDatabase.CreateAsync();
        await SeedAsync(database);

        await using var db = database.CreateContext();
        var repository = new PublicStatsRepository(db);
        var service = new PublicStatsService(repository);

        var stats = await service.GetPublicStatsAsync();

        // Live + Successful + Failed = 3; Draft excluded
        Assert.Equal(3, stats.PublicCampaigns);
        Assert.Equal(1, stats.LiveCampaigns);
        Assert.Equal(1, stats.SuccessfulCampaigns);

        // Paid only: 100 + 50 + 25 = 175 (Refunded 40 and Pending 10 ignored)
        Assert.Equal(175m, stats.TotalRaised);

        // Two Paid pledges from BackerA + one from BackerB → 2 distinct backers
        Assert.Equal(2, stats.TotalBackers);

        // Public campaigns Goal > 0:
        // Live: 50/100 * 100 = 50
        // Successful: 150/200 * 100 = 75
        // Failed: 10/100 * 100 = 10
        // Average = (50 + 75 + 10) / 3 = 45 → rounds to 45.0
        Assert.Equal(45.0m, stats.AverageFundedPercent);
    }

    [PostgresFact]
    public async Task GetPublicStats_EmptyDatabase_ReturnsZeros()
    {
        await using var database = await PostgresTestDatabase.CreateAsync();
        // Seed only Role/User/Category so FK constraints are satisfied if needed elsewhere;
        // no campaigns or pledges.
        await SeedMinimalAsync(database);

        await using var db = database.CreateContext();
        var service = new PublicStatsService(new PublicStatsRepository(db));

        var stats = await service.GetPublicStatsAsync();

        Assert.Equal(0, stats.PublicCampaigns);
        Assert.Equal(0, stats.LiveCampaigns);
        Assert.Equal(0, stats.SuccessfulCampaigns);
        Assert.Equal(0m, stats.TotalRaised);
        Assert.Equal(0, stats.TotalBackers);
        Assert.Equal(0m, stats.AverageFundedPercent);
    }

    private static async Task SeedMinimalAsync(PostgresTestDatabase database)
    {
        await using var db = database.CreateContext();

        db.Roles.Add(new Role { Id = 1, Name = "CampaignOwner" });
        db.Users.Add(new User
        {
            Id = OwnerId,
            FullName = "Owner",
            Email = "owner@test.com",
            PasswordHash = "h",
            RoleId = 1,
            CreatedAt = DateTime.UtcNow
        });
        db.Categories.Add(new Category { Id = CategoryId, Name = "Tech" });

        await db.SaveChangesAsync();
    }

    private static async Task SeedAsync(PostgresTestDatabase database)
    {
        await using var db = database.CreateContext();

        db.Roles.AddRange(
            new Role { Id = 1, Name = "CampaignOwner" },
            new Role { Id = 2, Name = "Backer" });

        db.Users.AddRange(
            new User
            {
                Id = OwnerId,
                FullName = "Owner",
                Email = "owner@test.com",
                PasswordHash = "h",
                RoleId = 1,
                CreatedAt = DateTime.UtcNow
            },
            new User
            {
                Id = BackerAId,
                FullName = "Backer A",
                Email = "a@test.com",
                PasswordHash = "h",
                RoleId = 2,
                CreatedAt = DateTime.UtcNow
            },
            new User
            {
                Id = BackerBId,
                FullName = "Backer B",
                Email = "b@test.com",
                PasswordHash = "h",
                RoleId = 2,
                CreatedAt = DateTime.UtcNow
            });

        db.Categories.Add(new Category { Id = CategoryId, Name = "Tech" });

        // Public: Live (Raised 50 / Goal 100)
        db.Campaigns.Add(new Campaign
        {
            Id = 1,
            OwnerId = OwnerId,
            CategoryId = CategoryId,
            Title = "Live campaign",
            Summary = "s",
            Story = "story",
            Goal = 100m,
            RaisedAmount = 50m,
            Status = CampaignStatus.Live,
            DurationDays = 30,
            CreatedAt = DateTime.UtcNow
        });

        // Public: Successful (Raised 150 / Goal 200)
        db.Campaigns.Add(new Campaign
        {
            Id = 2,
            OwnerId = OwnerId,
            CategoryId = CategoryId,
            Title = "Successful campaign",
            Summary = "s",
            Story = "story",
            Goal = 200m,
            RaisedAmount = 150m,
            Status = CampaignStatus.Successful,
            DurationDays = 30,
            CreatedAt = DateTime.UtcNow,
            ClosedAt = DateTime.UtcNow
        });

        // Public: Failed (Raised 10 / Goal 100)
        db.Campaigns.Add(new Campaign
        {
            Id = 3,
            OwnerId = OwnerId,
            CategoryId = CategoryId,
            Title = "Failed campaign",
            Summary = "s",
            Story = "story",
            Goal = 100m,
            RaisedAmount = 10m,
            Status = CampaignStatus.Failed,
            DurationDays = 30,
            CreatedAt = DateTime.UtcNow,
            ClosedAt = DateTime.UtcNow
        });

        // Excluded: Draft
        db.Campaigns.Add(new Campaign
        {
            Id = 4,
            OwnerId = OwnerId,
            CategoryId = CategoryId,
            Title = "Draft campaign",
            Summary = "s",
            Story = "story",
            Goal = 500m,
            RaisedAmount = 0m,
            Status = CampaignStatus.Draft,
            DurationDays = 30,
            CreatedAt = DateTime.UtcNow
        });

        var now = DateTime.UtcNow;

        // Two Paid pledges from same backer (count once for TotalBackers)
        db.Pledges.Add(new Pledge
        {
            CampaignId = 1,
            BackerId = BackerAId,
            Amount = 100m,
            Status = PledgeStatus.Paid,
            CreatedAt = now,
            PaidAt = now
        });
        db.Pledges.Add(new Pledge
        {
            CampaignId = 2,
            BackerId = BackerAId,
            Amount = 50m,
            Status = PledgeStatus.Paid,
            CreatedAt = now,
            PaidAt = now
        });

        // Third Paid from different backer
        db.Pledges.Add(new Pledge
        {
            CampaignId = 2,
            BackerId = BackerBId,
            Amount = 25m,
            Status = PledgeStatus.Paid,
            CreatedAt = now,
            PaidAt = now
        });

        // Must not count toward TotalRaised / TotalBackers
        db.Pledges.Add(new Pledge
        {
            CampaignId = 1,
            BackerId = BackerBId,
            Amount = 40m,
            Status = PledgeStatus.Refunded,
            CreatedAt = now,
            PaidAt = now.AddDays(-1),
            RefundedAt = now
        });
        db.Pledges.Add(new Pledge
        {
            CampaignId = 3,
            BackerId = BackerAId,
            Amount = 10m,
            Status = PledgeStatus.Pending,
            CreatedAt = now
        });

        await db.SaveChangesAsync();
    }
}