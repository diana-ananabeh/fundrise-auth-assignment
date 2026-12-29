using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Infra.Data;
using FundRise.Infra.Repository;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace FundRise.Tests;

public class FinancialReportRepositoryTests
{
    private static readonly DateTime StartDate =
        new(2026, 5, 1, 0, 0, 0, DateTimeKind.Utc);

    private static readonly DateTime EndDateExclusive =
        new(2026, 6, 1, 0, 0, 0, DateTimeKind.Utc);

    private static async Task<AppDbContext> CreateDatabaseAsync()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        var db = new AppDbContext(options);

        db.Campaigns.AddRange(
            CreateCampaign(1, 10, CampaignStatus.Successful,
                StartDate),

            CreateCampaign(2, 20, CampaignStatus.Failed,
                StartDate.AddDays(5)),

            CreateCampaign(3, 10, CampaignStatus.Cancelled,
                EndDateExclusive.AddTicks(-1)),

            CreateCampaign(4, 10, CampaignStatus.Successful,
                EndDateExclusive),

            CreateCampaign(5, 10, CampaignStatus.Successful,
                StartDate.AddTicks(-1)),

            CreateCampaign(6, 10, CampaignStatus.Live,
                StartDate.AddDays(10)),

            CreateCampaign(7, 10, CampaignStatus.Draft,
                null)
        );

        db.Pledges.AddRange(
            CreatePledge(1, 1, 500m, PledgeStatus.Paid),

            CreatePledge(2, 1, 200m, PledgeStatus.Refunded),

            CreatePledge(3, 1, 100m, PledgeStatus.Pending),

            CreatePledge(4, 1, 300m, PledgeStatus.Failed),

            CreatePledge(5, 2, 400m, PledgeStatus.Refunded)
        );

        await db.SaveChangesAsync();

        db.ChangeTracker.Clear();

        return db;
    }

    private static Campaign CreateCampaign(
        int id,
        int ownerId,
        CampaignStatus status,
        DateTime? closedAt)
    {
        return new Campaign
        {
            Id = id,
            OwnerId = ownerId,
            CategoryId = 1,
            Title = $"Test Campaign {id}",
            Summary = "Test campaign summary",
            Story = "Test campaign story",
            Goal = 1000m,
            Status = status,
            CreatedAt = StartDate.AddDays(-30),
            ClosedAt = closedAt,
            DurationDays = 30
        };
    }

    private static Pledge CreatePledge(
        int id,
        int campaignId,
        decimal amount,
        PledgeStatus status)
    {
        return new Pledge
        {
            Id = id,
            CampaignId = campaignId,
            BackerId = 100,
            Amount = amount,
            Status = status,
            GatewayReference = $"test-order-{id}",
            CreatedAt = StartDate.AddDays(-5),

            PaidAt = status is
                PledgeStatus.Paid or PledgeStatus.Refunded
                    ? StartDate.AddDays(-3)
                    : null,

            RefundedAt = status == PledgeStatus.Refunded
                ? StartDate.AddDays(1)
                : null
        };
    }

    [Fact]
    public async Task GetReportAsync_CalculatesFinancialTotalsCorrectly()
    {
        await using var db = await CreateDatabaseAsync();

        var repository = new FinancialReportRepository(db);

        var result = await repository.GetReportAsync(
            StartDate,
            EndDateExclusive,
            null);

        var campaign = Assert.Single(
    result, c => c.CampaignId == 1);

        Assert.Equal(1000m, campaign.Goal);
        Assert.Equal(700m, campaign.RaisedAmount);
        Assert.Equal(200m, campaign.RefundedAmount);
        Assert.Equal(500m, campaign.NetAmount);
        Assert.Equal(2, campaign.PledgeCount);

        Assert.Equal(
            CampaignStatus.Successful,
            campaign.Status);
    }

    [Fact]
    public async Task GetReportAsync_AdminReturnsAllMatchingCampaigns()
    {
        await using var db = await CreateDatabaseAsync();

        var repository = new FinancialReportRepository(db);

        var result = await repository.GetReportAsync(
            StartDate,
            EndDateExclusive,
            null);

        Assert.Equal(3, result.Count);

        Assert.Equal(
            new[] { 1, 2, 3 },
            result.Select(c => c.CampaignId).ToArray());
    }

    [Theory]
    [InlineData(10)]
    [InlineData(20)]
    public async Task GetReportAsync_OwnerReturnsOnlyOwnCampaigns(
        int ownerId)
    {
        await using var db = await CreateDatabaseAsync();

        var repository = new FinancialReportRepository(db);

        var result = await repository.GetReportAsync(
            StartDate,
            EndDateExclusive,
            ownerId);

        var expectedIds = ownerId == 10
            ? new[] { 1, 3 }
            : new[] { 2 };

        Assert.Equal(
            expectedIds,
            result.Select(c => c.CampaignId).ToArray());
    }

    [Fact]
    public async Task GetReportAsync_RespectsDateBoundaries()
    {
        await using var db = await CreateDatabaseAsync();

        var repository = new FinancialReportRepository(db);

        var result = await repository.GetReportAsync(
            StartDate,
            EndDateExclusive,
            null);

        var ids = result.Select(c => c.CampaignId).ToArray();

        // Exact start date is included.
        Assert.Contains(1, ids);

        // Immediately before the exclusive end is included.
        Assert.Contains(3, ids);

        // Exact exclusive end date is excluded.
        Assert.DoesNotContain(4, ids);

        // Immediately before the start date is excluded.
        Assert.DoesNotContain(5, ids);
    }

    [Fact]
    public async Task GetReportAsync_ReturnsOnlyFinalStatuses()
    {
        await using var db = await CreateDatabaseAsync();

        var repository = new FinancialReportRepository(db);

        var result = await repository.GetReportAsync(
            StartDate,
            EndDateExclusive,
            null);

        Assert.Contains(result,
            c => c.Status == CampaignStatus.Successful);

        Assert.Contains(result,
            c => c.Status == CampaignStatus.Failed);

        Assert.Contains(result,
            c => c.Status == CampaignStatus.Cancelled);

        Assert.DoesNotContain(result,
            c => c.Status == CampaignStatus.Live);

        Assert.DoesNotContain(result,
            c => c.Status == CampaignStatus.Draft);
    }

    [Fact]
    public async Task GetReportAsync_NoPledgesReturnsZeroAmounts()
    {
        await using var db = await CreateDatabaseAsync();

        var repository = new FinancialReportRepository(db);

        var result = await repository.GetReportAsync(
            StartDate,
            EndDateExclusive,
            null);

        var campaign = Assert.Single(
    result, c => c.CampaignId == 3);

        Assert.Equal(0m, campaign.RaisedAmount);
        Assert.Equal(0m, campaign.RefundedAmount);
        Assert.Equal(0m, campaign.NetAmount);
        Assert.Equal(0, campaign.PledgeCount);
    }

    [Fact]
    public async Task GetReportAsync_FullyRefundedCampaignReturnsZeroNet()
    {
        await using var db = await CreateDatabaseAsync();

        var repository = new FinancialReportRepository(db);

        var result = await repository.GetReportAsync(
            StartDate,
            EndDateExclusive,
            null);

        var campaign = Assert.Single(
    result, c => c.CampaignId == 2);

        Assert.Equal(400m, campaign.RaisedAmount);
        Assert.Equal(400m, campaign.RefundedAmount);
        Assert.Equal(0m, campaign.NetAmount);
        Assert.Equal(1, campaign.PledgeCount);
    }

    [Fact]
    public async Task GetReportAsync_NoMatchingCampaignsReturnsEmptyList()
    {
        await using var db = await CreateDatabaseAsync();

        var repository = new FinancialReportRepository(db);

        var result = await repository.GetReportAsync(
            StartDate,
            EndDateExclusive,
            999);

        Assert.Empty(result);
    }
}