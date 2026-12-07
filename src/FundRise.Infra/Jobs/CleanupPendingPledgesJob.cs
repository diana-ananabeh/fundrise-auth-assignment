using FundRise.Core.Entities;
using FundRise.Core.Exceptions;
using FundRise.Core.Repository;
using FundRise.Core.Service;
using Microsoft.Extensions.Logging;

namespace FundRise.Infra.Jobs;

// JOB-03: Expire pending pledges after 24 hours.
public class CleanupPendingPledgesJob(
    IPledgeRepository pledgeRepository,
    IPayPalService payPalService,
    ILogger<CleanupPendingPledgesJob> logger)
{
    public async Task RunAsync()
    {
        var cutoff = DateTime.UtcNow.AddHours(-24);

        var pledges = await pledgeRepository
            .GetExpiredPendingPledgesAsync(cutoff);

        int expiredCount = 0;

        foreach (var pledge in pledges)
        {
            var expired = await pledgeRepository
                .ExpirePendingPledgeAsync(
                    pledge.Id,
                    cutoff,
                    CanExpireAsync);

            if (expired)
                expiredCount++;
        }

        logger.LogInformation(
            "[JOB-03] Cleanup completed. Candidates: {Candidates}, " +
            "Expired: {Expired}, Skipped: {Skipped}.",
            pledges.Count,
            expiredCount,
            pledges.Count - expiredCount);
    }

    private async Task<bool> CanExpireAsync(Pledge pledge)
    {
        // Preserve pledges with existing capture information.
        if (!string.IsNullOrWhiteSpace(pledge.CaptureId))
            return false;

        // No PayPal order was recorded.
        if (string.IsNullOrWhiteSpace(pledge.GatewayReference))
            return true;

        try
        {
            var capture = await payPalService
                .GetCaptureDetailsAsync(pledge.GatewayReference);

            // Preserve captured or potentially captured payments.
            if (!string.IsNullOrWhiteSpace(capture.CaptureId))
            {
                logger.LogWarning(
                    "[JOB-03] Pledge {PledgeId} requires reconciliation.",
                    pledge.Id);

                return false;
            }

            return capture.Status is
                "CREATED" or
                "APPROVED" or
                "SAVED" or
                "VOIDED";
        }
        catch (ExternalServiceException ex)
        {
            logger.LogWarning(
                ex,
                "[JOB-03] Unable to verify payment for pledge {PledgeId}.",
                pledge.Id);

            return false;
        }
    }
}