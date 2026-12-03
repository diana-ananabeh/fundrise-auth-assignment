using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Infra.Data;
using FundRise.Infra.Repository;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Tests;

public class PendingPledgeCleanupRepositoryTests
{
    private static AppDbContext CreateContext()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        return new AppDbContext(options);
    }

    [Theory]
    [InlineData(25, true)]
    [InlineData(24, true)]
    [InlineData(23, false)]
    public async Task ExpiredPendingQuery_Respects24HourBoundary(
        int ageInHours,
        bool expected)
    {
        await using var context = CreateContext();

        var now = DateTime.UtcNow;

        context.Pledges.Add(new Pledge
        {
            Id = 1,
            Amount = 100m,
            Status = PledgeStatus.Pending,
            CreatedAt = now.AddHours(-ageInHours)
        });

        await context.SaveChangesAsync();

        var repository = new PledgeRepository(context);

        var result = await repository
            .GetExpiredPendingPledgesAsync(now.AddHours(-24));

        Assert.Equal(expected, result.Any());
    }

    [Theory]
    [InlineData(PledgeStatus.Pending, true)]
    [InlineData(PledgeStatus.Paid, false)]
    [InlineData(PledgeStatus.Failed, false)]
    [InlineData(PledgeStatus.Refunded, false)]
    public async Task ExpiredPendingQuery_FiltersByStatus(
        PledgeStatus status,
        bool expected)
    {
        await using var context = CreateContext();

        var now = DateTime.UtcNow;

        context.Pledges.Add(new Pledge
        {
            Id = 1,
            Amount = 100m,
            Status = status,
            CreatedAt = now.AddHours(-48)
        });

        await context.SaveChangesAsync();

        var repository = new PledgeRepository(context);

        var result = await repository
            .GetExpiredPendingPledgesAsync(now.AddHours(-24));

        Assert.Equal(expected, result.Any());
    }

    [Fact]
    public async Task ExpiredPendingQuery_NoPledges_ReturnsEmptyList()
    {
        await using var context = CreateContext();

        var repository = new PledgeRepository(context);

        var result = await repository
            .GetExpiredPendingPledgesAsync(
                DateTime.UtcNow.AddHours(-24));

        Assert.Empty(result);
    }
}