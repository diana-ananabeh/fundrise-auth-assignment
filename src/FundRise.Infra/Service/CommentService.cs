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

namespace FundRise.Infra.Service;

public class CommentService(
    ICommentRepository commentRepository,
    ICampaignRepository campaignRepository,
    IUserRepository userRepository,
    ICurrentUser currentUser,
    IValidator<CreateCommentRequest> validator)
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

        if (request.ParentId.HasValue)
        {
            var parent = await commentRepository
                .GetByIdAsync(request.ParentId.Value, ct);

            if (parent is null ||
                parent.CampaignId != campaignId ||
                parent.IsHidden)
            {
                throw new NotFoundException(
                    "Parent comment was not found.");
            }
        }

        var comment = new Comment
        {
            CampaignId = campaignId,
            UserId = currentUser.Id,
            ParentId = request.ParentId,
            Text = request.Text.Trim(),
            IsHidden = false,
            CreatedAt = DateTime.UtcNow
        };

        await commentRepository.AddAsync(comment, ct);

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

    public async Task<PagedResult<CommentResponse>>
        GetByCampaignIdAsync(
            int campaignId,
            int page,
            int pageSize,
            CancellationToken ct = default)
    {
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

    private static bool IsPublic(CampaignStatus status)
    {
        return status is CampaignStatus.Live
            or CampaignStatus.Successful
            or CampaignStatus.Failed;
    }
}
