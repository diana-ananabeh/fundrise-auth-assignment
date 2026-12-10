namespace FundRise.Core.Service;

public interface ICommentModerationService
{
    Task HideAsync(int commentId, CancellationToken ct = default);
}
