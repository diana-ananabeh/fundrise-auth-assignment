
using FluentValidation;
using FundRise.Core.DTOs.Campaigns;
using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Core.Exceptions;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Core.Service;

namespace FundRise.Infra.Service;

public class CampaignService(
    ICampaignRepository campaignRepository,
    ICategoryRepository categoryRepository,
    IRewardTierRepository rewardTierRepository,
    ICurrentUser currentUser,
    INotificationService notificationService,
    IValidator<CreateCampaignRequest> createValidator,
    IValidator<UpdateCampaignRequest> updateValidator
) : ICampaignService
{
    public async Task<CampaignResponse> CreateAsync(CreateCampaignRequest request)
    {
        await createValidator.ValidateAndThrowAsync(request);

        var category = await categoryRepository.GetByIdAsync(request.CategoryId);

        if (category is null)
            throw new NotFoundException("Category not found.");

        var campaign = new Campaign
        {
            Title = request.Title,
            Summary = request.Summary,
            Story = request.Story,
            CategoryId = request.CategoryId,
            Goal = request.Goal,
            DurationDays = request.DurationDays,
            CoverImageUrl = request.CoverImageUrl,
            OwnerId = currentUser.Id,
            Status = CampaignStatus.Draft
        };

        await campaignRepository.AddAsync(campaign);

        return MapToResponse(campaign);
    }

    public async Task<CampaignResponse> UpdateAsync(
        int id,
        UpdateCampaignRequest request)
    {
        var campaign = await campaignRepository.GetByIdAsync(id);

        if (campaign is null)
            throw new NotFoundException("Campaign not found.");

        if (campaign.OwnerId != currentUser.Id)
            throw new ForbiddenException("You are not allowed to update this campaign.");

        if (campaign.Status != CampaignStatus.Draft &&
            campaign.Status != CampaignStatus.Rejected)
        {
            throw new BadRequestException(
                "Only Draft or Rejected campaigns can be updated.");
        }

        await updateValidator.ValidateAndThrowAsync(request);

        var category = await categoryRepository.GetByIdAsync(request.CategoryId);

        if (category is null)
            throw new NotFoundException("Category not found.");

        campaign.Title = request.Title;
        campaign.Summary = request.Summary;
        campaign.Story = request.Story;
        campaign.CategoryId = request.CategoryId;
        campaign.Goal = request.Goal;
        campaign.DurationDays = request.DurationDays;
        campaign.CoverImageUrl = request.CoverImageUrl;

        await campaignRepository.UpdateAsync(campaign);

        return MapToResponse(campaign);
    }

    public async Task<CampaignResponse> GetByIdAsync(int id)
    {
        var campaign = await campaignRepository.GetByIdAsync(id);

        if (campaign is null)
            throw new NotFoundException("Campaign not found.");

        if (campaign.OwnerId != currentUser.Id)
            throw new ForbiddenException("You are not allowed to view this campaign.");

        return MapToResponse(campaign);
    }

    public async Task<List<CampaignResponse>> GetPendingReviewAsync()
    {
        var campaigns = await campaignRepository.GetPendingReviewAsync();

        return campaigns
            .Select(MapToResponse)
            .ToList();
    }

    public async Task<CampaignResponse> SubmitAsync(int id)
    {
        var campaign = await campaignRepository.GetByIdAsync(id);

        if (campaign is null)
            throw new NotFoundException("Campaign not found.");

        if (campaign.OwnerId != currentUser.Id)
            throw new ForbiddenException("You are not allowed to submit this campaign.");

        if (campaign.Status != CampaignStatus.Draft)
            throw new BadRequestException(
                "Only Draft campaigns can be submitted for review.");

        var rewardTiers = await rewardTierRepository.GetByCampaignIdAsync(id);

        if (!rewardTiers.Any())
            throw new BadRequestException(
                "At least one reward tier is required before submitting a campaign.");

        campaign.Status = CampaignStatus.PendingReview;
        campaign.SubmittedAt = DateTime.UtcNow;

        await campaignRepository.UpdateAsync(campaign);

        await notificationService.NotifyAdminsAsync(
            "New campaign pending review",
            $"Campaign '{campaign.Title}' has been submitted for review.");

        return MapToResponse(campaign);
    }

    public async Task<CampaignResponse> ApproveAsync(int id)
    {
        var campaign = await campaignRepository.GetByIdAsync(id);

        if (campaign is null)
            throw new NotFoundException("Campaign not found.");

        if (campaign.Status != CampaignStatus.PendingReview)
            throw new BadRequestException(
                "Only PendingReview campaigns can be approved.");

        campaign.Status = CampaignStatus.Live;
        campaign.LaunchedAt = DateTime.UtcNow;
        campaign.EndDate = campaign.LaunchedAt.Value.AddDays(campaign.DurationDays);
        campaign.DecisionReason = null;

        await campaignRepository.UpdateAsync(campaign);

        await notificationService.NotifyAsync(
            campaign.OwnerId,
            "Campaign approved",
            $"Your campaign '{campaign.Title}' has been approved and is now live.");

        return MapToResponse(campaign);
    }

    public async Task<CampaignResponse> RejectAsync(
        int id,
        RejectCampaignRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Reason))
            throw new BadRequestException("Rejection reason is required.");

        if (request.Reason.Length > 1000)
            throw new BadRequestException(
                "Rejection reason cannot exceed 1000 characters.");

        var campaign = await campaignRepository.GetByIdAsync(id);

        if (campaign is null)
            throw new NotFoundException("Campaign not found.");

        if (campaign.Status != CampaignStatus.PendingReview)
            throw new BadRequestException(
                "Only PendingReview campaigns can be rejected.");

        campaign.Status = CampaignStatus.Rejected;
        campaign.DecisionReason = request.Reason;

        await campaignRepository.UpdateAsync(campaign);

        await notificationService.NotifyAsync(
            campaign.OwnerId,
            "Campaign rejected",
            $"Your campaign '{campaign.Title}' has been rejected. Reason: {request.Reason}");

        return MapToResponse(campaign);
    }

    public async Task<CampaignResponse> ResubmitAsync(int id)
    {
        var campaign = await campaignRepository.GetByIdAsync(id);

        if (campaign is null)
            throw new NotFoundException("Campaign not found.");

        if (campaign.OwnerId != currentUser.Id)
            throw new ForbiddenException(
                "You are not allowed to resubmit this campaign.");

        if (campaign.Status != CampaignStatus.Rejected)
            throw new BadRequestException(
                "Only Rejected campaigns can be resubmitted.");

        var rewardTiers = await rewardTierRepository.GetByCampaignIdAsync(id);

        if (!rewardTiers.Any())
            throw new BadRequestException(
                "At least one reward tier is required before resubmitting a campaign.");

        campaign.Status = CampaignStatus.PendingReview;
        campaign.SubmittedAt = DateTime.UtcNow;
        campaign.DecisionReason = null;

        await campaignRepository.UpdateAsync(campaign);

        return MapToResponse(campaign);
    }

    public async Task<List<CampaignResponse>> GetAllAsync()
    {
        var campaigns = await campaignRepository
            .GetAllByOwnerIdAsync(currentUser.Id);

        return campaigns
            .Select(MapToResponse)
            .ToList();
    }

    private static CampaignResponse MapToResponse(Campaign campaign)
    {
        return new CampaignResponse(
            campaign.Id,
            campaign.Title,
            campaign.Summary,
            campaign.Story,
            campaign.CategoryId,
            campaign.Goal,
            campaign.DurationDays,
            campaign.CoverImageUrl,
            campaign.Status,
            campaign.CreatedAt,
            campaign.SubmittedAt,
            campaign.LaunchedAt,
            campaign.EndDate,
            campaign.DecisionReason
        );
    }
}
