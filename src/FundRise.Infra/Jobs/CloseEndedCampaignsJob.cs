using FundRise.Core.Service;

namespace FundRise.Infra.Jobs;

public class CloseEndedCampaignsJob(ICampaignClosingService campaignClosingService)
{
    public Task RunAsync() => campaignClosingService.CloseEndedCampaignsAsync();
}
