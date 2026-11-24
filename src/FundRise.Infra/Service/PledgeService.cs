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
    IPayPalService payPalOrderService)
    : IPledgeService
{
    public async Task<CreatePledgeResponse> CreatePledgeAsync(
        int backerId,
        CreatePledgeRequest request)
    {
        await validator.ValidateAndThrowAsync(request);

        var campaign = await pledgeRepository
            .GetCampaignAsync(request.CampaignId);

        if (campaign is null)
            throw new InvalidOperationException(
                "Campaign not found.");

        if (campaign.Status != CampaignStatus.Live)
            throw new InvalidOperationException(
                "Only live campaigns can receive pledges.");

        if (request.RewardTierId.HasValue)
        {
            var tier = await pledgeRepository
                .GetRewardTierAsync(request.RewardTierId.Value);

            if (tier is null || tier.CampaignId != campaign.Id)
                throw new InvalidOperationException(
                    "Reward tier not found in this campaign.");

            if (request.Amount < tier.MinAmount)
                throw new InvalidOperationException(
                    "Amount is below the reward tier minimum.");

            if (tier.Limit.HasValue &&
                tier.ClaimedCount >= tier.Limit.Value)
                throw new InvalidOperationException(
                    "Reward tier is full.");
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
    await pledgeRepository
        .MarkPledgeFailedAsync(pledge.Id);

    throw;
}

await pledgeRepository.UpdateGatewayReferenceAsync(
    pledge.Id,
    payPalOrder.OrderId);

return new CreatePledgeResponse(
    pledge.Id,
    payPalOrder.OrderId,
    payPalOrder.ApprovalUrl);

    }
}
