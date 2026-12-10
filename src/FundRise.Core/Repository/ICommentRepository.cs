using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Comments;
using FundRise.Core.Entities;

namespace FundRise.Core.Repository;

public interface ICommentRepository
{
    Task AddAsync(
        Comment comment,
        CancellationToken ct = default);

    Task<Comment?> GetByIdAsync(
        int id,
        CancellationToken ct = default);

    Task<PagedResult<CommentResponse>> GetByCampaignIdAsync(
        int campaignId,
        int page,
        int pageSize,
        CancellationToken ct = default);
}
