using FluentValidation;
using FundRise.Core.Constants;
using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Campaigns;
using FundRise.Core.Enums;
using FundRise.Core.Exceptions;
using FundRise.Core.Mappings;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Core.Service;
using FundRise.Core.Workflow;
using Microsoft.Extensions.Logging;

namespace FundRise.Infra.Service;

public class CampaignService(
    ICampaignRepository campaignRepository,
    ICategoryRepository categoryRepository,
    IRewardTierRepository rewardTierRepository,
    ICurrentUser currentUser,
    INotificationService notificationService,
    IValidator<CreateCampaignRequest> createValidator,
    IValidator<UpdateCampaignRequest> updateValidator,
    IValidator<RejectCampaignRequest> rejectValidator,
    IValidator<CampaignListRequest> listValidator,
    IValidator<CancelCampaignRequest> cancelValidator,
    IRefundQueue refundQueue,
    IAuditLogger auditLogger,
    IAuditTransaction auditTransaction,
    ICampaignFollowerRepository followerRepository,
    ILogger<CampaignService> logger
) : ICampaignService
{
    // FR-12: the campaign page shows the latest updates only.
    // The full list is paged: GET api/campaigns/{campaignId}/updates (FR-14).
    private const int MaxUpdatesOnCampaignPage = 10;

    public async Task<CampaignResponse> CreateAsync(CreateCampaignRequest request)
    {
        await createValidator.ValidateAndThrowAsync(request);

        var category = await categoryRepository.GetByIdAsync(request.CategoryId);

        if (category is null)
            throw new NotFoundException("Category not found.");

        var campaign = request.ToEntity();

        campaign.OwnerId = currentUser.Id;
        campaign.Status = CampaignStatus.Draft;

        await campaignRepository.AddAsync(campaign);

        // The new campaign was built from the request, so its Category is not loaded.
        // We already have the category, so CategoryName is filled in the response.
        campaign.Category = category;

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
            throw new ForbiddenException("You are not allowed to update this campaign.");

        // Draft or Rejected only (the rule lives in CampaignTransitions)
        CampaignTransitions.EnsureEditable(campaign.Status);

        await updateValidator.ValidateAndThrowAsync(request);

        var category = await categoryRepository.GetByIdAsync(request.CategoryId);

        if (category is null)
            throw new NotFoundException("Category not found.");

        campaign.Title = request.Title;
        campaign.Summary = request.Summary;
        campaign.Story = request.Story;
        campaign.CategoryId = request.CategoryId;
        campaign.Category = category;   // the response must show the NEW category name
        campaign.Goal = request.Goal;
        campaign.DurationDays = request.DurationDays;
        campaign.CoverImageUrl = request.CoverImageUrl;

        await campaignRepository.UpdateAsync(campaign);

        return campaign.ToResponse();
    }

    // Brief section 2: a campaign that is not public is visible to its owner and to Admins
    public async Task<CampaignResponse> GetByIdAsync(int id)
    {
        var campaign = await campaignRepository.GetByIdAsync(id)
            ?? throw new NotFoundException($"Campaign with id {id} was not found.");

        if (!currentUser.IsInRole(Roles.Admin) && campaign.OwnerId != currentUser.Id)
            throw new ForbiddenException("You are not allowed to view this campaign.");

        return campaign.ToResponse();
    }

    // FR-12: the campaign page. Open to everyone for Live, Successful and Failed campaigns.
    // Draft, PendingReview, Rejected and Cancelled campaigns are visible only to their
    // owner and to Admins (brief section 2).
    public async Task<CampaignDetailsResponse> GetDetailsAsync(int id)
    {
        var info = await campaignRepository.GetOwnerAndStatusAsync(id)
            ?? throw new NotFoundException($"Campaign with id {id} was not found.");

        if (!CampaignVisibility.IsPublic(info.Status))
        {
            // A visitor has no token: 401. A logged-in user who is not the owner or an Admin: 403.
            if (!currentUser.IsAuthenticated)
                throw new UnauthorizedException("You must be logged in to view this campaign.");

            if (!currentUser.IsInRole(Roles.Admin) && info.OwnerId != currentUser.Id)
                throw new ForbiddenException("You are not allowed to view this campaign.");
        }

        var details = await campaignRepository.GetDetailsAsync(id, MaxUpdatesOnCampaignPage)
            ?? throw new NotFoundException($"Campaign with id {id} was not found.");

        // INT-04: IsFollowing only for roles that can follow (Backer / CampaignOwner).
        // Visitors and Admin always get false (matches Policies.CanBack on FollowsController).
        var isFollowing = false;
        if (currentUser.IsAuthenticated
            && (currentUser.IsInRole(Roles.Backer) || currentUser.IsInRole(Roles.CampaignOwner)))
        {
            isFollowing = await followerRepository.ExistsAsync(id, currentUser.Id);
        }

        return details with { IsFollowing = isFollowing };
    }

    // FR-11: the public list. Open to everyone, so it does not use currentUser.
    // The repository only ever returns Live, Successful and Failed campaigns.
    public async Task<PagedResult<CampaignListItemResponse>> GetPublicCampaignsAsync(
        int page, int pageSize, CampaignListRequest request)
    {
        await listValidator.ValidateAndThrowAsync(request);

        // Spaces around the search text are ignored, and a blank search means no search
        var search = string.IsNullOrWhiteSpace(request.Search)
            ? null
            : request.Search.Trim();

        return await campaignRepository.GetPublicPagedAsync(
            page, pageSize, request with { Search = search });
    }

    public async Task<PagedResult<CampaignResponse>> GetMyCampaignsAsync(
        int page, int pageSize)
        => await campaignRepository.GetPagedByOwnerIdAsync(currentUser.Id, page, pageSize);

    // ---------------------------------------------------------------
    // FR-10: Submit, approve, reject, resubmit (brief section 5.1)
    // The status changes only here, in the service layer. The client
    // never sends a status. CampaignTransitions decides if a change
    // is allowed and throws 400 if it is not.
    // Notifications are sent AFTER the status is saved, and a
    // notification problem never turns a saved action into a 500.
    // ---------------------------------------------------------------

    public async Task<PagedResult<CampaignResponse>> GetPendingReviewAsync(
        int page, int pageSize)
        => await campaignRepository.GetPendingReviewAsync(page, pageSize);

    // Draft -> PendingReview (owner)
    public async Task<CampaignResponse> SubmitAsync(int id)
    {
        var campaign = await campaignRepository.GetByIdAsync(id)
            ?? throw new NotFoundException($"Campaign with id {id} was not found.");

        if (campaign.OwnerId != currentUser.Id)
            throw new ForbiddenException("You are not allowed to submit this campaign.");

        CampaignTransitions.EnsureCanSubmit(campaign.Status);
        await EnsureHasRewardTierAsync(id, "submitting");

        campaign.Status = CampaignStatus.PendingReview;
        campaign.SubmittedAt = DateTime.UtcNow;

        await campaignRepository.UpdateAsync(campaign);

        await TryNotifyAsync(
            () => notificationService.NotifyAdminsAsync(
                "New campaign pending review",
                $"Campaign '{campaign.Title}' has been submitted for review.",
                NotificationLinks.AdminCampaignReview(campaign.Id)),
            campaign.Id,
            "submit");

        return campaign.ToResponse();
    }

    // PendingReview -> Live (admin)
    public async Task<CampaignResponse> ApproveAsync(int id)
    {
        var campaign = await campaignRepository.GetByIdAsync(id)
            ?? throw new NotFoundException($"Campaign with id {id} was not found.");

        CampaignTransitions.EnsureCanApprove(campaign.Status);

        var now = DateTime.UtcNow;

        campaign.Status = CampaignStatus.Live;
        campaign.LaunchedAt = now;
        campaign.EndDate = now.AddDays(campaign.DurationDays);
        campaign.DecisionReason = null;

        // BONUS-03: the status change and its audit record are saved in one
        // transaction, so a campaign is never approved without an audit record.
        await auditTransaction.ExecuteAsync(async () =>
        {
            await campaignRepository.UpdateAsync(campaign);

            await auditLogger.LogAsync(
                userId: currentUser.Id,
                action: "CampaignApproved",
                entityType: "Campaign",
                entityId: campaign.Id,
                details: $"Campaign '{campaign.Title}' approved. " +
                         $"It is now Live and ends on {campaign.EndDate:yyyy-MM-dd HH:mm} UTC.");
        });

        await TryNotifyAsync(
            () => notificationService.NotifyAsync(
                campaign.OwnerId,
                "Campaign approved",
                $"Your campaign '{campaign.Title}' has been approved and is now live.",
                NotificationLinks.Campaign(campaign.Id)),
            campaign.Id,
            "approve");

        return campaign.ToResponse();
    }

    // PendingReview -> Rejected (admin, reason required)
    public async Task<CampaignResponse> RejectAsync(
        int id,
        RejectCampaignRequest request)
    {
        await rejectValidator.ValidateAndThrowAsync(request);

        var campaign = await campaignRepository.GetByIdAsync(id)
            ?? throw new NotFoundException($"Campaign with id {id} was not found.");

        CampaignTransitions.EnsureCanReject(campaign.Status);

        var reason = request.Reason.Trim();

        campaign.Status = CampaignStatus.Rejected;
        campaign.DecisionReason = reason;

        // BONUS-03: status change and audit record in one transaction.
        await auditTransaction.ExecuteAsync(async () =>
        {
            await campaignRepository.UpdateAsync(campaign);

            await auditLogger.LogAsync(
                userId: currentUser.Id,
                action: "CampaignRejected",
                entityType: "Campaign",
                entityId: campaign.Id,
                details: $"Campaign '{campaign.Title}' rejected. Reason: {reason}");
        });

        await TryNotifyAsync(
    () => notificationService.NotifyAsync(
        campaign.OwnerId,
        "Campaign rejected",
        $"Your campaign '{campaign.Title}' has been rejected. Please review the rejection reason.",
        NotificationLinks.Campaign(campaign.Id)),
    campaign.Id,
    "reject");

        return campaign.ToResponse();
    }

    // Rejected -> PendingReview (owner, after editing the campaign).
    // The brief gives "None" as the side effect, so admins are NOT notified here.

    // FR-22: Live -> Cancelled (admin, reason required).
    // Order matters: save the status first, then notify, then queue the refunds.
    // The refund job checks that the campaign is Cancelled, so it must never run before the save.
    public async Task<CampaignResponse> CancelAsync(
        int id,
        CancelCampaignRequest request)
    {
        await cancelValidator.ValidateAndThrowAsync(request);

        var campaign = await campaignRepository.GetByIdAsync(id)
            ?? throw new NotFoundException($"Campaign with id {id} was not found.");

        CampaignTransitions.EnsureCanCancel(campaign.Status);

        var reason = request.Reason.Trim();

        campaign.Status = CampaignStatus.Cancelled;
        campaign.DecisionReason = reason;
        campaign.ClosedAt = DateTime.UtcNow;

        // BONUS-03: status change and audit record in one transaction.
        // The notification and the refund queue stay AFTER it, so the refund job
        // only ever runs once the Cancelled status (and its audit record) is committed.
        await auditTransaction.ExecuteAsync(async () =>
        {
            await campaignRepository.UpdateAsync(campaign);

            await auditLogger.LogAsync(
                userId: currentUser.Id,
                action: "CampaignCancelled",
                entityType: "Campaign",
                entityId: campaign.Id,
                details: $"Campaign '{campaign.Title}' cancelled. Reason: {reason}");
        });

        await TryNotifyAsync(
            () => notificationService.NotifyAsync(
                campaign.OwnerId,
                "Campaign cancelled",
                $"Your campaign '{campaign.Title}' was cancelled by an admin. Reason: {reason} Paid pledges will be refunded.",
                NotificationLinks.Campaign(campaign.Id)),
            campaign.Id,
            "cancel");

        // Called AFTER the status is saved, so the refund job always sees a Cancelled campaign.
        // If queueing fails the campaign is already Cancelled (a final status), so cancelling
        // again is not possible. We log it with the campaign id and tell the admin clearly,
        // instead of returning a plain 500 or pretending everything worked.
        try
        {
            await refundQueue.EnqueueCampaignRefundsAsync(campaign.Id);
        }
        catch (Exception ex)
        {
            logger.LogError(
                ex,
                "[CANCEL] Campaign {CampaignId} was saved as Cancelled but its refunds could NOT be queued. Re-queue them with POST /api/dev/refunds/{CampaignId}.",
                campaign.Id,
                campaign.Id);

            throw new ExternalServiceException(
                $"Campaign {campaign.Id} was cancelled, but its refunds could not be queued. " +
                "The campaign stays Cancelled. Queue the refunds again with POST /api/dev/refunds/" +
                $"{campaign.Id}.",
                "CAMPAIGN_CANCELLED_REFUND_QUEUE_FAILED");
        }

        return campaign.ToResponse();
    }

    public async Task<CampaignResponse> ResubmitAsync(int id)
    {
        var campaign = await campaignRepository.GetByIdAsync(id)
            ?? throw new NotFoundException($"Campaign with id {id} was not found.");

        if (campaign.OwnerId != currentUser.Id)
            throw new ForbiddenException("You are not allowed to resubmit this campaign.");

        CampaignTransitions.EnsureCanResubmit(campaign.Status);
        await EnsureHasRewardTierAsync(id, "resubmitting");

        campaign.Status = CampaignStatus.PendingReview;
        campaign.SubmittedAt = DateTime.UtcNow;
        campaign.DecisionReason = null;

        await campaignRepository.UpdateAsync(campaign);

        return campaign.ToResponse();
    }

    // Brief section 5.1: submit and resubmit both need at least one reward tier
    private async Task EnsureHasRewardTierAsync(int campaignId, string action)
    {
        if (!await rewardTierRepository.AnyByCampaignIdAsync(campaignId))
            throw new BadRequestException(
                $"At least one reward tier is required before {action} a campaign.");
    }

    // The status is already saved when we get here. If the notification fails
    // we log a warning and carry on, so the client still gets its 200.
    private async Task TryNotifyAsync(Func<Task> notify, int campaignId, string action)
    {
        try
        {
            await notify();
        }
        catch (Exception ex)
        {
            logger.LogWarning(
                ex,
                "[CAMPAIGN] {Action} of campaign {CampaignId} was saved but the notification failed.",
                action,
                campaignId);
        }
    }


}
