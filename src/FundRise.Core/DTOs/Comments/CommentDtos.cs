namespace FundRise.Core.DTOs.Comments;

public record CreateCommentRequest(
    string Text,
    int? ParentId = null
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
);
