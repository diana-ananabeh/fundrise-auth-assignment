using FundRise.Core.Constants;
using FundRise.Core.Exceptions;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Core.Service;

namespace FundRise.Infra.Service;

public class CommentModerationService(
    ICommentModerationRepository repository,
    ICurrentUser currentUser) : ICommentModerationService
{
    public async Task HideAsync(int commentId, CancellationToken ct = default)
    {
        var comment = await repository.GetByIdWithCampaignAsync(commentId, ct)
            ?? throw new NotFoundException($"Comment {commentId} was not found.");

        var isOwner = comment.Campaign?.OwnerId == currentUser.Id;
        var isAdmin = currentUser.IsInRole(Roles.Admin);

        if (!isOwner && !isAdmin)
            throw new ForbiddenException("Only the campaign owner or an admin can hide comments.");

        if (!comment.IsHidden)
        {
            comment.IsHidden = true;
            await repository.SaveChangesAsync(ct);
        }
    }
}
