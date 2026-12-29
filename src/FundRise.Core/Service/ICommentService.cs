using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Comments;

namespace FundRise.Core.Service;

public interface ICommentService
{
    Task<CommentResponse> CreateAsync(
        int campaignId,
        CreateCommentRequest request,
        CancellationToken ct = default);

    Task<CommentResponse> ReplyAsync(
        int parentCommentId,
        CreateReplyRequest request,
        CancellationToken ct = default);

    Task<PagedResult<CommentResponse>> GetByCampaignIdAsync(
        int campaignId,
        int page,
        int pageSize,
        CancellationToken ct = default);
}
