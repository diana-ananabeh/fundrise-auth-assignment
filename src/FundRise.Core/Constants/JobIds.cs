namespace FundRise.Core.Constants;

// Ids of the RECURRING jobs (brief section 6.2). One place, so the schedule, the
// trigger endpoint and the Hangfire dashboard all use the same names (no typos).
// The refund job is not here: it is fire-and-forget and is queued through IRefundQueue.
public static class JobIds
{
    public const string CloseEndedCampaigns = "close-ended-campaigns";
    public const string EndingSoon = "ending-soon";
    public const string CleanupPendingPledges = "cleanup-pending-pledges";

    public static readonly string[] All =
    [
        CloseEndedCampaigns,
        EndingSoon,
        CleanupPendingPledges
    ];
}
