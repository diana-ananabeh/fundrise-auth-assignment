namespace FundRise.Core.Enums;

// The 7 statuses from brief section 5.1.
// Successful, Failed and Cancelled are final.
public enum CampaignStatus
{
    Draft,
    PendingReview,
    Live,
    Rejected,
    Successful,
    Failed,
    Cancelled
}
