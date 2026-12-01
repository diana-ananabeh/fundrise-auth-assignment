namespace FundRise.Core.Constants;

// Numbers used by the public campaign list (FR-11), in one place
public static class CampaignListRules
{
    // "Ending soon" = a Live campaign that ends within this many hours
    // (48 hours is the same window the brief uses for the ending-soon notification)
    public const int EndingSoonHours = 48;

    // The ending-soon JOB runs once a day. Looking only at campaigns that end between
    // 24 and 48 hours from now means each campaign is picked up by exactly one daily run,
    // so followers get ONE notification (and one email), not one per day.
    public const int EndingSoonNotifyFromHours = 24;

    public const int MaxSearchLength = 100;
}
