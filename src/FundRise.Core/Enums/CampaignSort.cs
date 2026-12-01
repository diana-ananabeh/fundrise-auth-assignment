namespace FundRise.Core.Enums;

// The sort options of the public campaign list (FR-11)
public enum CampaignSort
{
    // Most recently launched first (the default)
    Newest,

    // Highest RaisedAmount first
    MostFunded,

    // Live campaigns closest to their end date first, then the closed ones
    EndingSoon
}
