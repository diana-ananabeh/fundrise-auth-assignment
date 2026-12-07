using FluentValidation;
using FundRise.Core.DTOs.Audit;
using FundRise.Core.Entities;
using FundRise.Core.Validators;
using FundRise.Infra.Data;
using FundRise.Infra.Repository;
using FundRise.Infra.Service;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Tests;

public class AuditLogQueryTests
{
    private static AppDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase($"AuditLogQueryTests_{Guid.NewGuid()}")
            .Options;

        return new AppDbContext(options);
    }

    private static async Task SeedAsync(AppDbContext db)
    {
        var user1 = new User { Id = 1, FullName = "Admin", Email = "admin@test.com", PasswordHash = "hash" };
        var user2 = new User { Id = 2, FullName = "Owner", Email = "owner@test.com", PasswordHash = "hash" };
        db.Users.AddRange(user1, user2);

        db.AuditLogs.AddRange(
            new AuditLog { Id = 1, UserId = 1, Action = "CategoryCreated", EntityType = "Category", EntityId = 1, Details = "d1", CreatedAt = new DateTime(2026, 1, 10, 0, 0, 0, DateTimeKind.Utc) },
            new AuditLog { Id = 2, UserId = 2, Action = "CampaignCreated", EntityType = "Campaign", EntityId = 5, Details = "d2", CreatedAt = new DateTime(2026, 2, 10, 0, 0, 0, DateTimeKind.Utc) },
            new AuditLog { Id = 3, UserId = 2, Action = "CampaignSubmitted", EntityType = "Campaign", EntityId = 5, Details = "d3", CreatedAt = new DateTime(2026, 3, 10, 0, 0, 0, DateTimeKind.Utc) },
            new AuditLog { Id = 4, UserId = 1, Action = "CampaignApproved", EntityType = "Campaign", EntityId = 5, Details = "d4", CreatedAt = new DateTime(2026, 4, 10, 0, 0, 0, DateTimeKind.Utc) }
        );

        await db.SaveChangesAsync();
    }

    [Fact]
    public async Task GetAuditLogsAsync_FiltersByUserId()
    {
        await using var db = CreateDbContext();
        await SeedAsync(db);
        var service = new AuditLogQueryService(new EfAuditLogQueryRepository(db), new AuditLogFilterValidator());

        var result = await service.GetAuditLogsAsync(new AuditLogFilterDto(UserId: 2));

        Assert.Equal(2, result.TotalCount);
        Assert.All(result.Items, item => Assert.Equal(2, item.UserId));
    }

    [Fact]
    public async Task GetAuditLogsAsync_FiltersByAction()
    {
        await using var db = CreateDbContext();
        await SeedAsync(db);
        var service = new AuditLogQueryService(new EfAuditLogQueryRepository(db), new AuditLogFilterValidator());

        var result = await service.GetAuditLogsAsync(new AuditLogFilterDto(Action: "CampaignApproved"));

        Assert.Equal(1, result.TotalCount);
        Assert.Equal("CampaignApproved", result.Items.Single().Action);
    }

    [Fact]
    public async Task GetAuditLogsAsync_FiltersByDateRange()
    {
        await using var db = CreateDbContext();
        await SeedAsync(db);
        var service = new AuditLogQueryService(new EfAuditLogQueryRepository(db), new AuditLogFilterValidator());

        var result = await service.GetAuditLogsAsync(new AuditLogFilterDto(
            From: new DateTime(2026, 2, 1, 0, 0, 0, DateTimeKind.Utc),
            To: new DateTime(2026, 3, 31, 0, 0, 0, DateTimeKind.Utc)));

        Assert.Equal(2, result.TotalCount);
    }

    [Fact]
    public async Task GetAuditLogsAsync_CombinesFiltersAndPaginates()
    {
        await using var db = CreateDbContext();
        await SeedAsync(db);
        var service = new AuditLogQueryService(new EfAuditLogQueryRepository(db), new AuditLogFilterValidator());

        var page1 = await service.GetAuditLogsAsync(new AuditLogFilterDto(UserId: 2, Page: 1, PageSize: 1));
        var page2 = await service.GetAuditLogsAsync(new AuditLogFilterDto(UserId: 2, Page: 2, PageSize: 1));

        Assert.Equal(2, page1.TotalCount);
        Assert.Single(page1.Items);
        Assert.Single(page2.Items);
        Assert.NotEqual(page1.Items.First().Id, page2.Items.First().Id);
    }

    [Fact]
    public async Task GetAuditLogsAsync_EmptyResults_ReturnsEmptyPagedResult()
    {
        await using var db = CreateDbContext();
        await SeedAsync(db);
        var service = new AuditLogQueryService(new EfAuditLogQueryRepository(db), new AuditLogFilterValidator());

        var result = await service.GetAuditLogsAsync(new AuditLogFilterDto(Action: "NonExistentAction"));

        Assert.Equal(0, result.TotalCount);
        Assert.Empty(result.Items);
    }

    [Fact]
    public async Task GetAuditLogsAsync_LargePageNumber_DoesNotOverflow()
    {
        await using var db = CreateDbContext();
        await SeedAsync(db);
        var service = new AuditLogQueryService(new EfAuditLogQueryRepository(db), new AuditLogFilterValidator());

        var result = await service.GetAuditLogsAsync(new AuditLogFilterDto(Page: int.MaxValue, PageSize: 50));

        Assert.Equal(4, result.TotalCount);
        Assert.Empty(result.Items);
    }

    [Theory]
    [InlineData(0, 20, null)]
    [InlineData(1, 0, null)]
    [InlineData(1, 51, null)]
    [InlineData(1, 20, 0)]
    [InlineData(1, 20, -5)]
    public async Task GetAuditLogsAsync_InvalidParameters_ThrowsValidationException(
        int page, int pageSize, int? userId)
    {
        await using var db = CreateDbContext();
        var service = new AuditLogQueryService(new EfAuditLogQueryRepository(db), new AuditLogFilterValidator());

        await Assert.ThrowsAsync<ValidationException>(() =>
            service.GetAuditLogsAsync(new AuditLogFilterDto(UserId: userId, Page: page, PageSize: pageSize)));
    }
}
