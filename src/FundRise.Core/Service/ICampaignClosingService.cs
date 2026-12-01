namespace FundRise.Core.Service;

public interface ICampaignClosingService
{
    Task CloseEndedCampaignsAsync(CancellationToken ct = default);
}
