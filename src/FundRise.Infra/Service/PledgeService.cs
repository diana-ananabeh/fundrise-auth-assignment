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
    IPayPalService payPalOrderService) : IPledgeService
{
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

        // Save the Order ID before checking the approval URL.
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
}