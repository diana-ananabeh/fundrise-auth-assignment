using FundRise.Core.Service;

namespace FundRise.Infra.Jobs;

public class EndingSoonJob(IEndingSoonService endingSoonService)
{
    public Task RunAsync() => endingSoonService.NotifyFollowersOfEndingCampaignsAsync();
}