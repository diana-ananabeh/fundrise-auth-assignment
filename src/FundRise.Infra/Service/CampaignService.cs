
using FluentValidation;
using FundRise.Core.DTOs.Campaigns;
using FundRise.Core.Enums;
using FundRise.Core.Exceptions;
using FundRise.Core.Mappings;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Core.Service;

namespace FundRise.Infra.Service;

public class CampaignService(
    ICampaignRepository campaignRepository,
    ICategoryRepository categoryRepository,
    ICurrentUser currentUser,
    IValidator<CreateCampaignRequest> createValidator,
    IValidator<UpdateCampaignRequest> updateValidator) : ICampaignService
{
    public async Task<CampaignResponse> CreateAsync(
        CreateCampaignRequest request)
    {
        // Validate request before saving
        await createValidator.ValidateAndThrowAsync(request);

        var category = await categoryRepository.GetByIdAsync(request.CategoryId);

        if (category is null)
            throw new NotFoundException("Category not found.");

        var campaign = request.ToEntity();

        campaign.OwnerId = currentUser.Id;
        campaign.Status = CampaignStatus.Draft;

        await campaignRepository.AddAsync(campaign);

        return campaign.ToResponse();
    }

    public async Task<CampaignResponse> UpdateAsync(
        int id,
        UpdateCampaignRequest request)
    {
        var campaign = await campaignRepository.GetByIdAsync(id);

        if (campaign is null)
            throw new NotFoundException("Campaign not found.");

        if (campaign.OwnerId != currentUser.Id)
            throw new ForbiddenException(
                "You are not allowed to edit this campaign.");

        if (campaign.Status != CampaignStatus.Draft)
            throw new BadRequestException(
                "Only draft campaigns can be edited.");

        // Validate request before updating
        await updateValidator.ValidateAndThrowAsync(request);

        var category = await categoryRepository.GetByIdAsync(request.CategoryId);

        if (category is null)
            throw new NotFoundException("Category not found.");

        campaign.Title = request.Title.Trim();
        campaign.Summary = request.Summary.Trim();
        campaign.Story = request.Story.Trim();
        campaign.CategoryId = request.CategoryId;
        campaign.Goal = request.Goal;
        campaign.DurationDays = request.DurationDays;
        campaign.CoverImageUrl = request.CoverImageUrl?.Trim();

        await campaignRepository.UpdateAsync(campaign);

        return campaign.ToResponse();
    }

    public async Task<CampaignResponse> GetByIdAsync(int id)
    {
        var campaign = await campaignRepository.GetByIdAsync(id);

        if (campaign is null)
            throw new NotFoundException("Campaign not found.");

        if (campaign.OwnerId != currentUser.Id)
            throw new ForbiddenException(
                "You are not allowed to view this campaign.");

        return campaign.ToResponse();
    }

    public async Task<List<CampaignResponse>> GetAllAsync()
    {
        var campaigns = await campaignRepository
            .GetAllByOwnerIdAsync(currentUser.Id);

        return campaigns
            .Select(campaign => campaign.ToResponse())
            .ToList();
    }
}
