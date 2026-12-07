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
            new AuditLog { Id = 3, UserId = 2, Action = "CampaignCreated", EntityType = "Campaign", EntityId = 6, Details = "d3", CreatedAt = new DateTime(2026, 2, 10, 0, 0, 0, DateTimeKind.Utc) },
            new AuditLog { Id = 4, UserId = 2, Action = "CampaignSubmitted", EntityType = "Campaign", EntityId = 5, Details = "d4", CreatedAt = new DateTime(2026, 3, 10, 0, 0, 0, DateTimeKind.Utc) },
            new AuditLog { Id = 5, UserId = 1, Action = "CampaignApproved", EntityType = "Campaign", EntityId = 5, Details = "d5", CreatedAt = new DateTime(2026, 4, 10, 0, 0, 0, DateTimeKind.Utc) }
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

        Assert.Equal(3, result.TotalCount);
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

        Assert.Equal(3, result.TotalCount);
    }

    [Fact]
    public async Task GetAuditLogsAsync_CombinesFiltersAndPaginates()
    {
        await using var db = CreateDbContext();
        await SeedAsync(db);
        var service = new AuditLogQueryService(new EfAuditLogQueryRepository(db), new AuditLogFilterValidator());

        var from = new DateTime(2026, 2, 1, 0, 0, 0, DateTimeKind.Utc);
        var to = new DateTime(2026, 2, 28, 0, 0, 0, DateTimeKind.Utc);

        var page1 = await service.GetAuditLogsAsync(new AuditLogFilterDto(
            UserId: 2, Action: "CampaignCreated", From: from, To: to, Page: 1, PageSize: 1));
        var page2 = await service.GetAuditLogsAsync(new AuditLogFilterDto(
            UserId: 2, Action: "CampaignCreated", From: from, To: to, Page: 2, PageSize: 1));

        Assert.Equal(2, page1.TotalCount);
        Assert.Single(page1.Items);
        Assert.Single(page2.Items);
        // Same CreatedAt -> Id descending tie-breaker (Id 3 before Id 2)
        Assert.Equal(3, page1.Items.First().Id);
        Assert.Equal(2, page2.Items.First().Id);
    }

    [Fact]
    public async Task GetAuditLogsAsync_OrdersByCreatedAtDescendingThenIdDescending()
    {
        await using var db = CreateDbContext();
        await SeedAsync(db);
        var service = new AuditLogQueryService(new EfAuditLogQueryRepository(db), new AuditLogFilterValidator());

        var result = await service.GetAuditLogsAsync(new AuditLogFilterDto(Page: 1, PageSize: 10));

        Assert.Equal([5, 4, 3, 2, 1], result.Items.Select(x => x.Id).ToArray());
    }

    [Fact]
    public async Task GetAuditLogsAsync_InvalidDateRange_ThrowsValidationException()
    {
        await using var db = CreateDbContext();
        var service = new AuditLogQueryService(new EfAuditLogQueryRepository(db), new AuditLogFilterValidator());

        await Assert.ThrowsAsync<ValidationException>(() =>
            service.GetAuditLogsAsync(new AuditLogFilterDto(
                From: new DateTime(2026, 5, 1, 0, 0, 0, DateTimeKind.Utc),
                To: new DateTime(2026, 4, 1, 0, 0, 0, DateTimeKind.Utc))));
    }

    [Fact]
    public async Task GetAuditLogsAsync_ReadsRealAuditRecordsCreatedByAuditLogger()
    {
        await using var db = CreateDbContext();
        db.Users.Add(new User { Id = 10, FullName = "Admin", Email = "admin10@test.com", PasswordHash = "hash" });
        await db.SaveChangesAsync();

        var logger = new AuditLogger(db);
        await logger.LogAsync(10, "CategoryCreated", "Category", 42, "Created category 'Tech'");

        var service = new AuditLogQueryService(new EfAuditLogQueryRepository(db), new AuditLogFilterValidator());
        var result = await service.GetAuditLogsAsync(new AuditLogFilterDto(UserId: 10, Action: "CategoryCreated"));

        Assert.Equal(1, result.TotalCount);
        var item = Assert.Single(result.Items);
        Assert.Equal(10, item.UserId);
        Assert.Equal("admin10@test.com", item.UserEmail);
        Assert.Equal("CategoryCreated", item.Action);
        Assert.Equal("Category", item.EntityType);
        Assert.Equal(42, item.EntityId);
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

        Assert.Equal(5, result.TotalCount);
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
