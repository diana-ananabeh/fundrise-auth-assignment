using System.Globalization;
using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Core.Exceptions;
using FundRise.Core.Repository;
using FundRise.Core.Service;
using Microsoft.Extensions.Logging;

namespace FundRise.Infra.Service;

public class RefundService(
    IPledgeRepository pledgeRepository,
    IPayPalService payPalService,
    INotificationService notificationService,
    IAuditLogger auditLogger,
    IAuditTransaction auditTransaction,
    ILogger<RefundService> logger) : IRefundService
{
    // FR-21: Refund every Paid pledge of a Failed or Cancelled campaign
    public async Task RefundCampaignPledgesAsync(int campaignId)
    {
        var campaign = await pledgeRepository
            .GetCampaignAsync(campaignId);

        // Retrying cannot fix these two cases, so we log and stop.
        if (campaign is null)
        {
            logger.LogWarning(
                "[REFUND] Campaign {CampaignId} not found. Nothing to refund.",
                campaignId);

            return;
        }

        // Brief 5.2: only a Failed or Cancelled campaign refunds its pledges.
        if (campaign.Status is not
            (CampaignStatus.Failed or CampaignStatus.Cancelled))
        {
            logger.LogWarning(
                "[REFUND] Campaign {CampaignId} is {Status}. Refunds are only allowed for Failed or Cancelled campaigns.",
                campaignId,
                campaign.Status);

            return;
        }

        // Pledges that are already Refunded are not returned here,
        // so a retry only touches the pledges that are still unfinished.
        var pledges = await pledgeRepository
            .GetPaidPledgesByCampaignAsync(campaignId);

        var failedCount = 0;

        foreach (var pledge in pledges)
        {
            try
            {
                await RefundPledgeAsync(pledge, campaign);
            }
            catch (Exception ex)
            {
                // One bad pledge must not stop the others from being refunded.
                failedCount++;

                logger.LogError(
                    ex,
                    "[REFUND] Pledge {PledgeId} of campaign {CampaignId} could not be refunded.",
                    pledge.Id,
                    campaignId);
            }
        }

        logger.LogInformation(
            "[REFUND] Campaign {CampaignId}: {Total} paid pledge(s), {Failed} failed.",
            campaignId,
            pledges.Count,
            failedCount);

        // Throwing makes Hangfire retry the job later (for example PayPal was down).
        if (failedCount > 0)
        {
            throw new ExternalServiceException(
                $"{failedCount} refund(s) failed for campaign {campaignId}.");
        }
    }

    // FR-21: Refund one pledge: PayPal first, then our database (with the audit record), then the notification
    private async Task RefundPledgeAsync(
        Pledge pledge,
        Campaign campaign)
    {
        // A Paid pledge always has a CaptureId. Without it PayPal cannot refund.
        if (string.IsNullOrWhiteSpace(pledge.CaptureId))
        {
            throw new ExternalServiceException(
                $"Paid pledge {pledge.Id} has no CaptureId.");
        }

        // The pledge id is the idempotency key, so a retry never refunds twice.
        var refund = await payPalService.RefundPaymentAsync(
            pledge.CaptureId,
            pledge.Id);

        // Only a completed refund counts.
        if (refund.Status != "COMPLETED" ||
            string.IsNullOrWhiteSpace(refund.RefundId))
        {
            throw new ExternalServiceException(
                $"PayPal refund for pledge {pledge.Id} is not completed.");
        }

        var updated = false;

        // BONUS-04: the Refunded status and its audit record are saved in one
        // transaction. If either fails, the pledge stays Paid and the job retries
        // it with the same idempotency key.
        await auditTransaction.ExecuteAsync(async () =>
        {
            updated = await pledgeRepository.MarkPledgeRefundedAsync(
                pledge.Id,
                refund.RefundId);

            if (!updated)
            {
                return;
            }

            var refundAmount = pledge.Amount.ToString(
                "0.00",
                CultureInfo.InvariantCulture);

            // userId is null: the background job refunds, not a logged-in user.
            await auditLogger.LogAsync(
                userId: null,
                action: "PledgeRefunded",
                entityType: "Pledge",
                entityId: pledge.Id,
                details: $"Pledge {pledge.Id} refunded. Campaign ID: {campaign.Id}. " +
                         $"Amount: {refundAmount} USD. Refund reference: {refund.RefundId}.");
        });

        // Another run of the job already finished this pledge.
        if (!updated)
        {
            return;
        }

        await NotifyBackerAsync(pledge, campaign);
    }

    // FR-23: Tell the backer. Called after the refund is saved.
    private async Task NotifyBackerAsync(
        Pledge pledge,
        Campaign campaign)
    {
        var reason = campaign.Status == CampaignStatus.Cancelled
            ? "was cancelled"
            : "did not reach its goal";

        var amount = pledge.Amount.ToString(
            "0.00",
            CultureInfo.InvariantCulture);

        try
        {
            await notificationService.NotifyAsync(
                pledge.BackerId,
                "Refund issued",
                $"Your pledge of {amount} USD to \"{campaign.Title}\" was refunded because the campaign {reason}.",
                "/my-pledges");
        }
        catch (Exception ex)
        {
            // The refund is already saved. A notification problem must not fail the job.
            logger.LogWarning(
                ex,
                "[REFUND] Pledge {PledgeId} was refunded but the notification failed.",
                pledge.Id);
        }
    }
}
