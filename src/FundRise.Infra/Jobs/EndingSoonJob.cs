using FundRise.Core.Service;
using Hangfire;

namespace FundRise.Infra.Jobs;

public class EndingSoonJob(IEndingSoonService endingSoonService)
{
    // No automatic retry: a retry after a partial run would notify some followers twice.
    // The job runs again tomorrow anyway, and an admin can trigger it by hand.
    [AutomaticRetry(Attempts = 0)]
    public Task RunAsync() => endingSoonService.NotifyFollowersOfEndingCampaignsAsync();
}