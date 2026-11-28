using FluentValidation;
using FundRise.Core.DTOs.Payments;
using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Core.Repository;
using FundRise.Core.Service;
using FundRise.Core.Exceptions;

namespace FundRise.Infra.Service;

public class PledgeService(
    IPledgeRepository pledgeRepository,
    IValidator<CreatePledgeRequest> validator,
    IPayPalService payPalOrderService,
    IPdfReceiptService pdfReceiptService) : IPledgeService
{
    // FR-16: Create pledge
    public async Task<CreatePledgeResponse> CreatePledgeAsync(
        int backerId,
        CreatePledgeRequest request)
    {
        await validator.ValidateAndThrowAsync(request);

        var campaign = await pledgeRepository
            .GetCampaignAsync(request.CampaignId);

        if (campaign is null)
        {
            throw new NotFoundException("Campaign not found.");
        }

        // FR-19: Prevent owners from backing their own campaigns.
        if (campaign.OwnerId == backerId)
        {
            throw new ForbiddenException(
                "You cannot back your own campaign.");
        }

        // FR-19: Only live campaigns can receive pledges.
        if (campaign.Status != CampaignStatus.Live)
        {
            throw new BadRequestException(
                "Only live campaigns can receive pledges.");
        }

        if (request.RewardTierId.HasValue)
        {
            var tier = await pledgeRepository
                .GetRewardTierAsync(request.RewardTierId.Value);

            if (tier is null || tier.CampaignId != campaign.Id)
            {
                throw new NotFoundException(
                    "Reward tier not found in this campaign.");
            }

            if (request.Amount < tier.MinAmount)
            {
                throw new BadRequestException(
                    "Amount is below the reward tier minimum.");
            }

            if (tier.Limit.HasValue &&
                tier.ClaimedCount >= tier.Limit.Value)
            {
                throw new ConflictException(
                    "Reward tier is full.");
            }
        }

        var pledge = new Pledge
        {
            CampaignId = request.CampaignId,
            BackerId = backerId,
            RewardTierId = request.RewardTierId,
            Amount = request.Amount,
            Status = PledgeStatus.Pending,
            CreatedAt = DateTime.UtcNow
        };

        pledge = await pledgeRepository
            .CreatePendingPledgeAsync(pledge);

        PayPalOrderResponse payPalOrder;

        try
        {
            payPalOrder = await payPalOrderService
                .CreateOrderAsync(pledge.Amount);
        }
        catch (PayPalOrderCreationException)
        {
            // Confirmed failure: release the reward reservation.
            await pledgeRepository.MarkPledgeFailedAsync(pledge.Id);

            throw;
        }
        catch (Exception ex) when (
            ex is HttpRequestException ||
            ex is OperationCanceledException ||
            ex is System.Text.Json.JsonException)
        {
            // Ambiguous failure: keep the pledge Pending.
            throw new ExternalServiceException(
                "Unable to confirm PayPal order creation.");
        }

        // Save Order ID before checking the approval URL.
        await pledgeRepository.UpdateGatewayReferenceAsync(
            pledge.Id,
            payPalOrder.OrderId);

        if (string.IsNullOrWhiteSpace(payPalOrder.ApprovalUrl))
        {
            throw new ExternalServiceException(
                "PayPal order was created, but the approval URL was not returned.");
        }

        return new CreatePledgeResponse(
            pledge.Id,
            payPalOrder.OrderId,
            payPalOrder.ApprovalUrl);
    }

    // FR-17: Capture payment
    public async Task<CapturePledgeResponse> CapturePledgeAsync(
        int backerId,
        string orderId)
    {
        if (string.IsNullOrWhiteSpace(orderId))
        {
            throw new BadRequestException(
                "PayPal Order ID is required.");
        }

        var existingPledge = await pledgeRepository
            .GetPledgeByGatewayReferenceAsync(orderId);

        if (existingPledge is null)
        {
            throw new NotFoundException("Pledge not found.");
        }

        // Ensure the pledge belongs to the current user.
        if (existingPledge.BackerId != backerId)
        {
            throw new ForbiddenException(
                "You cannot capture another user's pledge.");
        }

        // Idempotency: return existing result.
        if (existingPledge.Status != PledgeStatus.Pending)
        {
            return ToCaptureResponse(existingPledge);
        }

        // Execute capture inside a single transaction.
        return await pledgeRepository
            .ExecuteCaptureTransactionAsync(
                orderId,
                async () =>
                {
                    // Reload pledge after acquiring campaign lock.
                    var pledge = await pledgeRepository
                        .GetPledgeByGatewayReferenceAsync(orderId)
                        ?? throw new NotFoundException(
                            "Pledge not found.");

                    if (pledge.BackerId != backerId)
                    {
                        throw new ForbiddenException(
                            "You cannot capture another user's pledge.");
                    }

                    // Prevent duplicate processing.
                    if (pledge.Status != PledgeStatus.Pending)
                    {
                        return ToCaptureResponse(pledge);
                    }

                    var campaign = await pledgeRepository
                        .GetCampaignAsync(pledge.CampaignId)
                        ?? throw new NotFoundException(
                            "Campaign not found.");

                    // Check for an existing PayPal capture.
                    var capture = await payPalOrderService
                        .GetCaptureDetailsAsync(orderId);

                    // Do not capture payments for non-live campaigns.
                    if (campaign.Status != CampaignStatus.Live)
                    {
                        if (!string.IsNullOrWhiteSpace(
                            capture.CaptureId))
                        {
                            throw new ConflictException(
                                "Existing PayPal capture requires reconciliation.");
                        }

                        // Mark pledge as failed and release reward tier.
                        await pledgeRepository
                            .MarkCaptureFailedAsync(pledge.Id);

                        var failedPledge = await pledgeRepository
                            .GetPledgeByGatewayReferenceAsync(orderId)
                            ?? throw new NotFoundException(
                                "Pledge not found.");

                        return ToCaptureResponse(failedPledge);
                    }

                    // Capture only if no completed capture exists.
                    if (capture.Status != "COMPLETED")
                    {
                        if (!string.IsNullOrWhiteSpace(
                            capture.CaptureId))
                        {
                            throw new ExternalServiceException(
                                "Existing PayPal capture is not completed.");
                        }

                        // The backer must approve the order first.
                        if (capture.Status != "APPROVED")
                        {
                            throw new BadRequestException(
                                "PayPal order is not approved.");
                        }

                        capture = await payPalOrderService
                            .CapturePaymentAsync(orderId);
                    }

                    // Verify capture completion.
                    if (capture.Status != "COMPLETED" ||
                        string.IsNullOrWhiteSpace(capture.CaptureId))
                    {
                        throw new ExternalServiceException(
                            "PayPal payment capture is not completed.");
                    }

                    // FR-17: Validate captured amount.
                    if (!capture.Amount.HasValue ||
                        capture.Amount.Value != pledge.Amount)
                    {
                        throw new ExternalServiceException(
                            "PayPal captured amount does not match the pledge amount.");
                    }

                    // FR-17: Validate captured currency.
                    if (!string.Equals(
                            capture.Currency,
                            "USD",
                            StringComparison.Ordinal))
                    {
                        throw new ExternalServiceException(
                            "PayPal captured currency must be USD.");
                    }

                    // Update pledge and campaign totals atomically.
                    await pledgeRepository.MarkPledgePaidAsync(
                        pledge.Id,
                        capture.CaptureId);

                    // Return the updated pledge.
                    var paidPledge = await pledgeRepository
                        .GetPledgeByGatewayReferenceAsync(orderId)
                        ?? throw new NotFoundException(
                            "Pledge not found.");

                    return ToCaptureResponse(paidPledge);
                });
    }

    // FR-17: Map pledge to capture response
    private static CapturePledgeResponse ToCaptureResponse(
        Pledge pledge)
    {
        return new CapturePledgeResponse(
            pledge.Id,
            pledge.GatewayReference!,
            pledge.CaptureId,
            pledge.Amount,
            pledge.Status.ToString(),
            pledge.PaidAt);
    }

    // FR-18: Get current backer's pledges
    public async Task<List<MyPledgeResponse>> GetMyPledgesAsync(
        int backerId)
    {
        var pledges = await pledgeRepository
            .GetMyPledgesAsync(backerId);

        return pledges.Select(pledge => new MyPledgeResponse(
            pledge.Id,
            pledge.CampaignId,
            pledge.Campaign!.Title,
            pledge.Amount,
            pledge.RewardTier?.Title,
            pledge.Status.ToString(),
            pledge.CreatedAt,
            pledge.PaidAt,
            pledge.Status == PledgeStatus.Paid
        )).ToList();
    }

    // FR-18: Generate receipt for an owned and paid pledge
    public async Task<byte[]> GetReceiptAsync(
        int pledgeId,
        int backerId)
    {
        var pledge = await pledgeRepository
            .GetMyPledgeByIdAsync(pledgeId, backerId);

        if (pledge is null)
        {
            throw new NotFoundException("Pledge not found.");
        }

        if (pledge.Status != PledgeStatus.Paid)
        {
            throw new BadRequestException(
                "Receipt is only available for paid pledges.");
        }

        return pdfReceiptService.GenerateReceipt(pledge);
    }
}