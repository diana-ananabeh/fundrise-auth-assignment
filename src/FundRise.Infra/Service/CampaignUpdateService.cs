using FluentValidation;
using FundRise.Core.Constants;
using FundRise.Core.DTOs;
using FundRise.Core.DTOs.CampaignUpdates;
using FundRise.Core.Enums;
using FundRise.Core.Exceptions;
using FundRise.Core.Mappings;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Core.Service;
using FundRise.Core.Workflow;
using Microsoft.Extensions.Logging;

namespace FundRise.Infra.Service;

public class CampaignUpdateService(
    ICampaignUpdateRepository updateRepository,
    ICurrentUser currentUser,
    IValidator<CreateCampaignUpdateRequest> validator,
    INotificationService notificationService,
    ILogger<CampaignUpdateService> logger) : ICampaignUpdateService
{
    public async Task<CampaignUpdateDto> CreateAsync(
        int campaignId,
        CreateCampaignUpdateRequest request,
        CancellationToken ct = default)
    {
        await validator.ValidateAndThrowAsync(request, ct);

        var campaign = await updateRepository.GetCampaignSummaryAsync(campaignId, ct)
            ?? throw new NotFoundException($"Campaign {campaignId} was not found.");

        if (campaign.OwnerId != currentUser.Id)
            throw new ForbiddenException("You can only post updates to your own campaigns.");

        // Draft, PendingReview and Rejected are not public yet. Cancelled is not public anymore
        // (brief section 2) and is a final status, so nothing new can be posted to it either.
        if (campaign.Status is CampaignStatus.Draft
            or CampaignStatus.PendingReview
            or CampaignStatus.Rejected
            or CampaignStatus.Cancelled)
            throw new BadRequestException("Cannot post updates to a campaign that is not public.");

        var update = request.ToEntity(campaignId);
        await updateRepository.AddAsync(update, ct);

        var recipientIds = await updateRepository.GetFollowerAndPaidBackerIdsAsync(campaignId, ct);
        var filteredRecipients = recipientIds.Where(id => id != currentUser.Id);

        var preview = update.Text.Length > 120
            ? $"{update.Text[..120]}..."
            : update.Text;
        var notificationMessage = $"{update.Title}: {preview}";

        try
        {
            await notificationService.NotifyManyAsync(
                filteredRecipients,
                $"New update on {campaign.Title}",
                notificationMessage,
                NotificationLinks.Campaign(campaignId),
                ct);
        }
        catch (Exception ex)
        {
            logger.LogWarning(
                ex,
                "Failed to broadcast campaign update {UpdateId} for campaign {CampaignId}.",
                update.Id,
                campaignId);
        }

        return update.ToDto();
    }

    public async Task<PagedResult<CampaignUpdateDto>> GetByCampaignIdAsync(
        int campaignId,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        var campaign = await updateRepository.GetCampaignSummaryAsync(campaignId, ct)
            ?? throw new NotFoundException($"Campaign {campaignId} was not found.");

        // Same rule as CampaignService.GetDetailsAsync (brief section 2): a campaign that is not
        // public is visible only to its owner and to Admins.
        // A visitor has no token: 401. A logged-in user who is not the owner or an Admin: 403.
        if (!CampaignVisibility.IsPublic(campaign.Status))
        {
            if (!currentUser.IsAuthenticated)
                throw new UnauthorizedException("You must be logged in to view this campaign.");

            if (!currentUser.IsInRole(Roles.Admin) && campaign.OwnerId != currentUser.Id)
                throw new ForbiddenException("You are not allowed to view this campaign.");
        }

        return await updateRepository.GetByCampaignIdAsync(campaignId, page, pageSize, ct);
    }
}
