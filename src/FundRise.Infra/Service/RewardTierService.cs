
using FluentValidation;
using FundRise.Core.DTOs.RewardTiers;
using FundRise.Core.Entities;
using FundRise.Core.Exceptions;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Core.Service;

namespace FundRise.Infra.Service;

public class RewardTierService(
    IRewardTierRepository rewardTierRepository,
    ICampaignRepository campaignRepository,
    ICurrentUser currentUser,
    IValidator<CreateRewardTierRequest> validator) : IRewardTierService
{
    public async Task<RewardTierResponse> CreateAsync(
        int campaignId,
        CreateRewardTierRequest request)
    {
        await validator.ValidateAndThrowAsync(request);

        var campaign = await campaignRepository.GetByIdAsync(campaignId);

        if (campaign is null)
            throw new NotFoundException("Campaign not found.");

        if (campaign.OwnerId != currentUser.Id)
            throw new ForbiddenException(
                "You are not allowed to add reward tiers to this campaign.");

        var existingTiers =
            await rewardTierRepository.GetByCampaignIdAsync(campaignId);

        if (existingTiers.Count >= 5)
            throw new BadRequestException(
                "A campaign cannot have more than 5 reward tiers.");

        var rewardTier = new RewardTier
        {
            CampaignId = campaignId,
            Title = request.Title.Trim(),
            Description = request.Description.Trim(),
            MinAmount = request.MinAmount,
            Limit = request.Limit
        };

        await rewardTierRepository.AddAsync(rewardTier);

        return MapToResponse(rewardTier);
    }

    public async Task<List<RewardTierResponse>> GetByCampaignIdAsync(
        int campaignId)
    {
        var campaign = await campaignRepository.GetByIdAsync(campaignId);

        if (campaign is null)
            throw new NotFoundException("Campaign not found.");

        if (campaign.OwnerId != currentUser.Id)
            throw new ForbiddenException(
                "You are not allowed to view this campaign's reward tiers.");

        var rewardTiers =
            await rewardTierRepository.GetByCampaignIdAsync(campaignId);

        return rewardTiers.Select(MapToResponse).ToList();
    }

    private static RewardTierResponse MapToResponse(RewardTier rewardTier)
    {
        return new RewardTierResponse
        {
            Id = rewardTier.Id,
            CampaignId = rewardTier.CampaignId,
            Title = rewardTier.Title,
            Description = rewardTier.Description,
            MinAmount = rewardTier.MinAmount,
            Limit = rewardTier.Limit
        };
    }
}
