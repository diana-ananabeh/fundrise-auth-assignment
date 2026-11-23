namespace FundRise.Core.Constants;

// Role names in one place. A typo like "Admni" compiles as a string,
// but Roles.Admni is a compile error.
public static class Roles
{
    public const string Admin = "Admin";
    public const string CampaignOwner = "CampaignOwner";
    public const string Backer = "Backer";
}
