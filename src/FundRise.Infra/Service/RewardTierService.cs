
using FluentValidation;
using FundRise.Core.DTOs.RewardTiers;
using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Core.Exceptions;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Core.Service;

namespace FundRise.Infra.Service;

public class RewardTierService(
    IRewardTierRepository rewardTierRepository,
    ICampaignRepository campaignRepository,
    ICurrentUser currentUser,
    IValidator<CreateRewardTierRequest> createValidator,
    IValidator<UpdateRewardTierRequest> updateValidator) : IRewardTierService
{
    public async Task<RewardTierResponse> CreateAsync(
        int campaignId,
        CreateRewardTierRequest request)
    {
        await createValidator.ValidateAndThrowAsync(request);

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

    public async Task<RewardTierResponse> UpdateAsync(
        int campaignId,
        int rewardTierId,
        UpdateRewardTierRequest request)
    {
        var campaign = await campaignRepository.GetByIdAsync(campaignId);

        if (campaign is null)
            throw new NotFoundException("Campaign not found.");

        if (campaign.OwnerId != currentUser.Id)
            throw new ForbiddenException(
                "You are not allowed to edit reward tiers in this campaign.");

        if (campaign.Status != CampaignStatus.Draft)
            throw new BadRequestException(
                "Reward tiers can only be edited while the campaign is Draft.");

        var rewardTier = await rewardTierRepository.GetByIdAsync(
            campaignId,
            rewardTierId);

        if (rewardTier is null)
            throw new NotFoundException("Reward tier not found.");

        await updateValidator.ValidateAndThrowAsync(request);

        rewardTier.Title = request.Title.Trim();
        rewardTier.Description = request.Description.Trim();
        rewardTier.MinAmount = request.MinAmount;
        rewardTier.Limit = request.Limit;

        await rewardTierRepository.UpdateAsync(rewardTier);

        return MapToResponse(rewardTier);
    }

    public async Task DeleteAsync(
        int campaignId,
        int rewardTierId)
    {
        var campaign = await campaignRepository.GetByIdAsync(campaignId);

        if (campaign is null)
            throw new NotFoundException("Campaign not found.");

        if (campaign.OwnerId != currentUser.Id)
            throw new ForbiddenException(
                "You are not allowed to delete reward tiers from this campaign.");

        if (campaign.Status != CampaignStatus.Draft)
            throw new BadRequestException(
                "Reward tiers can only be deleted while the campaign is Draft.");

        var rewardTier = await rewardTierRepository.GetByIdAsync(
            campaignId,
            rewardTierId);

        if (rewardTier is null)
            throw new NotFoundException("Reward tier not found.");

        if (rewardTier.ClaimedCount != 0)
            throw new ConflictException(
                "A reward tier with claimed pledges cannot be deleted.");

        await rewardTierRepository.DeleteAsync(rewardTier);
    }

    private static RewardTierResponse MapToResponse(RewardTier rewardTier)
    {
        return new RewardTierResponse(
            rewardTier.Id,
            rewardTier.CampaignId,
            rewardTier.Title,
            rewardTier.Description,
            rewardTier.MinAmount,
            rewardTier.Limit
        );
    }
}
