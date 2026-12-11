
using FundRise.Core.Constants;
using FundRise.Core.DTOs.Payments;
using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Core.Exceptions;
using FundRise.Core.Service;
using FundRise.Infra.Data;
using FundRise.Infra.Repository;
using FundRise.Infra.Service;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Logging.Abstractions;

namespace FundRise.Tests;

// BONUS-04: refunds are written to the audit log.
public class RefundServiceAuditTests
{
    private const int CampaignId = 7;
    private const int FirstPledgeId = 41;
    private const int SecondPledgeId = 42;

    [PostgresFact]
    public async Task SuccessfulRefund_CreatesOnePledgeRefundedAuditLog()
    {
        await using var database = await PostgresTestDatabase.CreateAsync();
        await SeedAsync(database, FirstPledgeId);

        await using (var db = database.CreateContext())
        {
            var service = CreateService(db, new FakePayPal());

            await service.RefundCampaignPledgesAsync(CampaignId);

            // A second run must not log the same refund again.
            await service.RefundCampaignPledgesAsync(CampaignId);
        }

        await using var verify = database.CreateContext();
        var log = await verify.AuditLogs.SingleAsync();

        Assert.Null(log.UserId);
        Assert.Equal("PledgeRefunded", log.Action);
        Assert.Equal("Pledge", log.EntityType);
        Assert.Equal(FirstPledgeId, log.EntityId);
        Assert.Equal(
            "Pledge 41 refunded. Campaign ID: 7. Amount: 25.50 USD. Refund reference: REFUND-41.",
            log.Details);
    }

    [PostgresTheory]
    [InlineData("throws")]
    [InlineData("PENDING")]
    public async Task FailedRefund_DoesNotCreateAuditLog(string outcome)
    {
        await using var database = await PostgresTestDatabase.CreateAsync();
        await SeedAsync(database, FirstPledgeId);

        await using (var db = database.CreateContext())
        {
            var service = CreateService(db, new FakePayPal(outcome));

            await Assert.ThrowsAsync<ExternalServiceException>(
                () => service.RefundCampaignPledgesAsync(CampaignId));
        }

        await using var verify = database.CreateContext();

        Assert.Empty(await verify.AuditLogs.ToListAsync());
        Assert.Equal(PledgeStatus.Paid, (await verify.Pledges.SingleAsync()).Status);
    }

    [PostgresFact]
    public async Task AuditSaveFails_RollsBackThatPledgeOnly_AndRetryLogsItOnce()
    {
        await using var database = await PostgresTestDatabase.CreateAsync();
        await SeedAsync(database, FirstPledgeId, SecondPledgeId);

        await using (var db = database.CreateContext(new FailFirstSave()))
        {
            var service = CreateService(db, new FakePayPal());

            await Assert.ThrowsAsync<ExternalServiceException>(
                () => service.RefundCampaignPledgesAsync(CampaignId));
        }

        await using (var verify = database.CreateContext())
        {
            var pledges = await verify.Pledges.OrderBy(p => p.Id).ToListAsync();
            var log = await verify.AuditLogs.SingleAsync();

            Assert.Equal(PledgeStatus.Paid, pledges[0].Status);
            Assert.Null(pledges[0].RefundReference);
            Assert.Equal(PledgeStatus.Refunded, pledges[1].Status);
            Assert.Equal(SecondPledgeId, log.EntityId);
        }

        // Hangfire retries the job.
        await using (var db = database.CreateContext())
        {
            await CreateService(db, new FakePayPal())
                .RefundCampaignPledgesAsync(CampaignId);
        }

        await using var final = database.CreateContext();
        var ids = await final.AuditLogs
            .Select(a => a.EntityId)
            .OrderBy(id => id)
            .ToListAsync();

        Assert.Equal([FirstPledgeId, SecondPledgeId], ids);
    }

    private static RefundService CreateService(AppDbContext db, IPayPalService payPal)
    {
        return new RefundService(
            new PledgeRepository(db),
            payPal,
            new SilentNotifications(),
            new AuditLogger(db),
            new AuditTransaction(db),
            NullLogger<RefundService>.Instance);
    }

    private static async Task SeedAsync(
        PostgresTestDatabase database,
        params int[] pledgeIds)
    {
        await using var db = database.CreateContext();

        db.Roles.Add(new Role { Id = 1, Name = Roles.Backer });
        db.Users.Add(new User
        {
            Id = 1,
            FullName = "Test User",
            Email = "user@test.com",
            PasswordHash = "test-hash",
            RoleId = 1
        });
        db.Categories.Add(new Category { Id = 1, Name = "Education" });
        db.Campaigns.Add(new Campaign
        {
            Id = CampaignId,
            OwnerId = 1,
            CategoryId = 1,
            Title = "Library roof",
            Summary = "Fix the roof",
            Story = "Our library needs a new roof.",
            Goal = 1000m,
            DurationDays = 30,
            Status = CampaignStatus.Failed,
            CreatedAt = DateTime.UtcNow
        });

        foreach (var id in pledgeIds)
        {
            db.Pledges.Add(new Pledge
            {
                Id = id,
                CampaignId = CampaignId,
                BackerId = 1,
                Amount = 25.5m,
                Status = PledgeStatus.Paid,
                CaptureId = $"CAPTURE-{id}",
                CreatedAt = DateTime.UtcNow
            });
        }

        await db.SaveChangesAsync();
    }

    // The first SaveChanges in the refund flow is the first audit record.
    private sealed class FailFirstSave : SaveChangesInterceptor
    {
        private bool _failed;

        public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
            DbContextEventData eventData,
            InterceptionResult<int> result,
            CancellationToken cancellationToken = default)
        {
            if (_failed)
                return ValueTask.FromResult(result);

            _failed = true;
            throw new DbUpdateException("Simulated audit failure.");
        }
    }

    // Only RefundPaymentAsync is used by RefundService.
    private sealed class FakePayPal(string outcome = "COMPLETED") : IPayPalService
    {
        public Task<PayPalRefundResponse> RefundPaymentAsync(string captureId, int pledgeId)
        {
            if (outcome == "throws")
                throw new ExternalServiceException("PayPal is down.");

            return Task.FromResult(
                new PayPalRefundResponse(outcome, $"REFUND-{pledgeId}"));
        }

        public Task<string> GetAccessTokenAsync() => throw new NotSupportedException();
        public Task<PayPalOrderResponse> CreateOrderAsync(decimal amount) => throw new NotSupportedException();
        public Task<string> CreateOrderAsync() => throw new NotSupportedException();
        public Task<string> GetOrderAsync(string orderId) => throw new NotSupportedException();
        public Task<string> CaptureOrderAsync(string orderId) => throw new NotSupportedException();
        public Task<PayPalCaptureResponse> CapturePaymentAsync(string orderId) => throw new NotSupportedException();
        public Task<PayPalCaptureResponse> GetCaptureDetailsAsync(string orderId) => throw new NotSupportedException();
        public Task<string> GetCaptureIdAsync(string orderId) => throw new NotSupportedException();
        public Task<string> RefundCaptureAsync(string captureId) => throw new NotSupportedException();
    }

    private sealed class SilentNotifications : INotificationService
    {
        public Task NotifyAsync(int userId, string title, string message,
            string? link = null, CancellationToken cancellationToken = default) => Task.CompletedTask;

        public Task NotifyManyAsync(IEnumerable<int> userIds, string title, string message,
            string? link = null, CancellationToken cancellationToken = default) => Task.CompletedTask;

        public Task NotifyAdminsAsync(string title, string message,
            string? link = null, CancellationToken cancellationToken = default) => Task.CompletedTask;
    }
}
