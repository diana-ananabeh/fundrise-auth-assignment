using FundRise.Core.Constants;
using Hangfire;

namespace FundRise.Infra.Jobs;

// The schedule of every recurring job, in one place (brief section 6.2).
// AddOrUpdate is safe to call on every startup: same id = update, not a duplicate.
// All times are UTC (brief section 4). Jordan is UTC+3.
public static class RecurringJobsRegistrar
{
    public static void Register(IRecurringJobManager manager)
    {
        var utc = new RecurringJobOptions { TimeZone = TimeZoneInfo.Utc };

        // Every hour
        manager.AddOrUpdate<CloseEndedCampaignsJob>(
            JobIds.CloseEndedCampaigns, job => job.RunAsync(), Cron.Hourly(), utc);

        // Every morning: 05:00 UTC = 08:00 in Jordan
        manager.AddOrUpdate<EndingSoonJob>(
            JobIds.EndingSoon, job => job.RunAsync(), Cron.Daily(5), utc);

        // Every night: 21:00 UTC = 00:00 in Jordan
        manager.AddOrUpdate<CleanupPendingPledgesJob>(
            JobIds.CleanupPendingPledges, job => job.RunAsync(), Cron.Daily(21), utc);
    }
}
