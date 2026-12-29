namespace FundRise.Core.DTOs.Comments;

public record CreateCommentRequest(
    string Text,
    int? ParentId = null
);

public record CreateReplyRequest(
    string Text
);

public record CommentResponse(
    int Id,
    int CampaignId,
    int UserId,
    string UserName,
    string? UserPhotoUrl,
    int? ParentId,
    string Text,
    DateTime CreatedAt
)
{
    public IReadOnlyList<CommentResponse> Replies { get; init; }
        = Array.Empty<CommentResponse>();
}

public record CommentPaginationRequest(
    int Page = 1,
    int PageSize = 10
);
