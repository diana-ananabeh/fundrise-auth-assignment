using FundRise.Core.Constants;
using Xunit;

namespace FundRise.Tests;

// INT-05: the exact Angular routes used in notifications.
public class NotificationLinksTests
{
    [Fact]
    public void Campaign_returns_the_campaign_page_route() =>
        Assert.Equal("/campaigns/42", NotificationLinks.Campaign(42));

    [Fact]
    public void AdminCampaignReview_returns_the_admin_review_route() =>
        Assert.Equal("/admin/campaigns/42/review", NotificationLinks.AdminCampaignReview(42));
}
