namespace FundRise.Core.Service;

public interface ICampaignClosingJob
{
    Task CloseEndedCampaignsAsync(CancellationToken ct = default);
}
