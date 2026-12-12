using FluentValidation;
using FundRise.Core.Constants;
using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Comments;
using FundRise.Core.Entities;
using FundRise.Core.Enums;
using FundRise.Core.Exceptions;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Core.Service;
using Microsoft.Extensions.Logging;

namespace FundRise.Infra.Service;

public class CommentService(
    ICommentRepository commentRepository,
    ICampaignRepository campaignRepository,
    IUserRepository userRepository,
    ICurrentUser currentUser,
    IValidator<CreateCommentRequest> validator,
    IValidator<CommentPaginationRequest> paginationValidator,
    IValidator<CreateReplyRequest> replyValidator,
    INotificationService notificationService,
    ILogger<CommentService> logger)
    : ICommentService
{
    public async Task<CommentResponse> CreateAsync(
        int campaignId,
        CreateCommentRequest request,
        CancellationToken ct = default)
    {
        if (!currentUser.IsAuthenticated)
        {
            throw new UnauthorizedException(
                "You must be logged in to post comments.");
        }

        await validator.ValidateAndThrowAsync(request, ct);

        var campaign = await campaignRepository
            .GetOwnerAndStatusAsync(campaignId)
            ?? throw new NotFoundException(
                $"Campaign with id {campaignId} was not found.");

        if (!IsPublic(campaign.Status))
        {
            throw new ForbiddenException(
                "Comments can only be posted on public campaigns.");
        }

        var user = await userRepository
            .GetByIdAsync(currentUser.Id);

        if (user is null || !user.IsActive)
        {
            throw new UnauthorizedException(
                "Your account is not available.");
        }

        var comment = new Comment
        {
            CampaignId = campaignId,
            UserId = currentUser.Id,
            ParentId = null,
            Text = request.Text.Trim(),
            IsHidden = false,
            CreatedAt = DateTime.UtcNow
        };

        await commentRepository.AddAsync(comment, ct);

        // BONUS-09: tell the campaign owner about the new comment.
        // The owner's own comments do not notify themselves.
        if (campaign.OwnerId != currentUser.Id)
        {
            await TryNotifyAsync(
                campaign.OwnerId,
                "New comment on your campaign",
                $"{user.FullName} commented: {Preview(comment.Text)}",
                comment.CampaignId,
                comment.Id,
                ct);
        }

        return new CommentResponse(
            comment.Id,
            comment.CampaignId,
            comment.UserId,
            user.FullName,
            user.PhotoUrl,
            comment.ParentId,
            comment.Text,
            comment.CreatedAt);
    }

    public async Task<CommentResponse> ReplyAsync(
        int parentCommentId,
        CreateReplyRequest request,
        CancellationToken ct = default)
    {
        if (!currentUser.IsAuthenticated)
        {
            throw new UnauthorizedException(
                "You must be logged in to reply to comments.");
        }

        if (!currentUser.IsInRole(Roles.CampaignOwner))
        {
            throw new ForbiddenException(
                "Only campaign owners can reply to comments.");
        }

        await replyValidator.ValidateAndThrowAsync(request, ct);

        var user = await userRepository
            .GetByIdAsync(currentUser.Id);

        if (user is null || !user.IsActive)
        {
            throw new UnauthorizedException(
                "Your account is not available.");
        }

        var parent = await commentRepository
            .GetByIdAsync(parentCommentId, ct);

        if (parent is null || parent.IsHidden)
        {
            throw new NotFoundException(
                $"Comment with id {parentCommentId} was not found.");
        }

        var campaign = await campaignRepository
            .GetOwnerAndStatusAsync(parent.CampaignId)
            ?? throw new NotFoundException(
                $"Campaign with id {parent.CampaignId} was not found.");

        if (campaign.OwnerId != currentUser.Id)
        {
            throw new ForbiddenException(
                "You can only reply to comments on your own campaigns.");
        }

        if (!IsPublic(campaign.Status))
        {
            throw new ForbiddenException(
                "Replies can only be posted on public campaigns.");
        }

        if (parent.ParentId.HasValue)
        {
            throw new ValidationException(
                "Replies can only be posted under original comments.");
        }

        var reply = new Comment
        {
            CampaignId = parent.CampaignId,
            UserId = currentUser.Id,
            ParentId = parent.Id,
            Text = request.Text.Trim(),
            IsHidden = false,
            CreatedAt = DateTime.UtcNow
        };

        await commentRepository.AddAsync(reply, ct);

        // BONUS-09: tell the original comment author about the owner's reply.
        // parent.UserId is the author of the comment being replied to.
        if (parent.UserId != currentUser.Id)
        {
            await TryNotifyAsync(
                parent.UserId,
                "The campaign owner replied to your comment",
                $"{user.FullName} replied: {Preview(reply.Text)}",
                reply.CampaignId,
                reply.Id,
                ct);
        }

        return new CommentResponse(
            reply.Id,
            reply.CampaignId,
            reply.UserId,
            user.FullName,
            user.PhotoUrl,
            reply.ParentId,
            reply.Text,
            reply.CreatedAt);
    }

    public async Task<PagedResult<CommentResponse>>
        GetByCampaignIdAsync(
            int campaignId,
            int page,
            int pageSize,
            CancellationToken ct = default)
    {
        var paginationRequest =
            new CommentPaginationRequest(page, pageSize);

        await paginationValidator.ValidateAndThrowAsync(
            paginationRequest,
            ct);

        var campaign = await campaignRepository
            .GetOwnerAndStatusAsync(campaignId)
            ?? throw new NotFoundException(
                $"Campaign with id {campaignId} was not found.");

        if (!IsPublic(campaign.Status))
        {
            if (!currentUser.IsAuthenticated)
            {
                throw new UnauthorizedException(
                    "You must be logged in to view this campaign.");
            }

            if (!currentUser.IsInRole(Roles.Admin) &&
                campaign.OwnerId != currentUser.Id)
            {
                throw new ForbiddenException(
                    "You are not allowed to view this campaign.");
            }
        }

        return await commentRepository.GetByCampaignIdAsync(
            campaignId,
            page,
            pageSize,
            ct);
    }

    // The comment is already saved, so a notification or email failure
    // must not turn a successful 201 into an error (same rule as campaign updates).
    private async Task TryNotifyAsync(
        int recipientId,
        string title,
        string message,
        int campaignId,
        int commentId,
        CancellationToken ct)
    {
        try
        {
            await notificationService.NotifyAsync(
                recipientId,
                title,
                message,
                NotificationLinks.Campaign(campaignId),
                ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(
                ex,
                "Failed to notify user {UserId} about comment {CommentId}.",
                recipientId,
                commentId);
        }
    }

    private static string Preview(string text)
    {
        return text.Length > 120 ? $"{text[..120]}..." : text;
    }

    private static bool IsPublic(CampaignStatus status)
    {
        return status is CampaignStatus.Live
            or CampaignStatus.Successful
            or CampaignStatus.Failed;
    }
}
