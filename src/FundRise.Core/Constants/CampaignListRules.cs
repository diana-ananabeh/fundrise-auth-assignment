namespace FundRise.Core.Constants;

// Numbers used by the public campaign list (FR-11), in one place
public static class CampaignListRules
{
    // "Ending soon" = a Live campaign that ends within this many hours
    // (48 hours is the same window the brief uses for the ending-soon notification)
    public const int EndingSoonHours = 48;

    public const int MaxSearchLength = 100;
}
