using FundRise.Core.Entities;

namespace FundRise.Core.Repository;

public interface ICommentModerationRepository
{
    Task<Comment?> GetByIdWithCampaignAsync(int commentId, CancellationToken ct = default);

    Task SaveChangesAsync(CancellationToken ct = default);
}
