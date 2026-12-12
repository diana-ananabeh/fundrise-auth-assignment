using FundRise.Core.Enums;

namespace FundRise.Core.Workflow;

// Brief section 2: the single rule for "can anyone see this campaign?".
// Live, Successful and Failed are public. Draft, PendingReview, Rejected and Cancelled
// are visible only to the owner and to Admins.
// CampaignService (details) and CampaignUpdateService (updates) both use this,
// so the two can never disagree.
public static class CampaignVisibility
{
    public static bool IsPublic(CampaignStatus status) =>
        status is CampaignStatus.Live or CampaignStatus.Successful or CampaignStatus.Failed;
}
