using FundRise.Core.Service;
using FundRise.Infra.Data;
using FundRise.Infra.Service;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace FundRise.Tests;

public class AuditLoggerTests
{
    private static AppDbContext CreateDatabase()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        return new AppDbContext(options);
    }

    [Fact]
    public async Task LogAsync_ShouldSaveUserAction()
    {
        await using var db = CreateDatabase();
        IAuditLogger logger = new AuditLogger(db);

        await logger.LogAsync(
            userId: 1,
            action: "CampaignApproved",
            entityType: "Campaign",
            entityId: 5,
            details: "Campaign approved by admin");

        db.ChangeTracker.Clear();

        var log = await db.AuditLogs.SingleAsync();

        Assert.True(log.Id > 0);
        Assert.Equal(1, log.UserId);
        Assert.Equal("CampaignApproved", log.Action);
        Assert.Equal("Campaign", log.EntityType);
        Assert.Equal(5, log.EntityId);
        Assert.Equal("Campaign approved by admin", log.Details);
    }

    [Fact]
    public async Task LogAsync_ShouldSupportSystemActions()
    {
        await using var db = CreateDatabase();
        IAuditLogger logger = new AuditLogger(db);

        await logger.LogAsync(
            userId: null,
            action: "Refund",
            entityType: "Pledge",
            entityId: 10);

        db.ChangeTracker.Clear();

        var log = await db.AuditLogs.SingleAsync();

        Assert.Null(log.UserId);
        Assert.Equal("Refund", log.Action);
        Assert.Equal("Pledge", log.EntityType);
        Assert.Equal(10, log.EntityId);
        Assert.Null(log.Details);
    }

    [Fact]
    public async Task LogAsync_ShouldUseUtcTimestamp()
    {
        await using var db = CreateDatabase();
        IAuditLogger logger = new AuditLogger(db);

        var before = DateTime.UtcNow;

        await logger.LogAsync(1, "RoleChanged", "User", 2);

        var after = DateTime.UtcNow;

        db.ChangeTracker.Clear();

        var log = await db.AuditLogs.SingleAsync();

        Assert.Equal(DateTimeKind.Utc, log.CreatedAt.Kind);
        Assert.InRange(log.CreatedAt, before, after);
    }

    [Fact]
    public async Task LogAsync_ShouldSaveMultipleLogs()
    {
        await using var db = CreateDatabase();
        IAuditLogger logger = new AuditLogger(db);

        await logger.LogAsync(1, "CampaignApproved", "Campaign", 5);
        await logger.LogAsync(1, "CampaignRejected", "Campaign", 6);

        db.ChangeTracker.Clear();

        Assert.Equal(2, await db.AuditLogs.CountAsync());
    }
}
