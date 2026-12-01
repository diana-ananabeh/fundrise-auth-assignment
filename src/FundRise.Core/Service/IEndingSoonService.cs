namespace FundRise.Core.Service;

public interface IEndingSoonService
{
    /// <summary>Notifies the followers of Live campaigns that end soon (FR-23, JOB-02).</summary>
    Task NotifyFollowersOfEndingCampaignsAsync(CancellationToken ct = default);
}