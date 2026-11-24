namespace FundRise.Core.Constants;

// Authorization policies. They turn the permission matrix of brief section 2 into names:
//   [Authorize(Policy = Policies.OwnerOnly)]
public static class Policies
{
    // Admin only: approve, reject, cancel, manage users and categories
    public const string AdminOnly = "AdminOnly";

    // Campaign Owner only: create and edit own campaigns, post updates
    public const string OwnerOnly = "OwnerOnly";

    // Backer OR Campaign Owner: back and follow campaigns (the matrix says Admin cannot)
    public const string CanBack = "CanBack";

    // Campaign Owner OR Admin: dashboards and report exports
    public const string OwnerOrAdmin = "OwnerOrAdmin";
}
