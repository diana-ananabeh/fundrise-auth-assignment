namespace FundRise.Core.Enums;

// The 4 statuses from brief section 5.2. Failed and Refunded are final.
public enum PledgeStatus
{
    Pending,
    Paid,
    Failed,
    Refunded
}
