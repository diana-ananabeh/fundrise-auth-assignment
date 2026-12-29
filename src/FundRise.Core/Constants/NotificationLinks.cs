namespace FundRise.Core.Constants;

// Every notification link in one place. These are Angular routes, not API routes.
// A typo here is caught by NotificationLinksTests instead of by a user clicking a dead link.
public static class NotificationLinks
{
    // Campaign page. Also used for campaign update notifications:
    // the page shows the latest updates (FR-12).
    public static string Campaign(int campaignId) => $"/campaigns/{campaignId}";

    // Admin review page for a campaign that was submitted for review.
    public static string AdminCampaignReview(int campaignId) => $"/admin/campaigns/{campaignId}/review";
}
