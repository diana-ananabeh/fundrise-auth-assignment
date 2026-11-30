using FundRise.Core.Enums;
using FundRise.Core.Exceptions;

namespace FundRise.Core.Workflow;

// The campaign transition rules of brief section 5.1, in ONE place.
// A plain class: no database, no HTTP, so it is easy to unit test.
// The service calls these methods before it changes a status.
// An invalid transition throws BadRequestException (400) with a clear message.
public static class CampaignTransitions
{
    // Successful, Failed and Cancelled are final (brief section 5.1)
    public static bool IsFinal(CampaignStatus status) =>
        status is CampaignStatus.Successful
               or CampaignStatus.Failed
               or CampaignStatus.Cancelled;

    // A campaign can be edited (and so can its reward tiers) only in these two statuses
    public static bool IsEditable(CampaignStatus status) =>
        status is CampaignStatus.Draft or CampaignStatus.Rejected;

    // Draft -> PendingReview
    public static void EnsureCanSubmit(CampaignStatus current) =>
        Ensure(current, CampaignStatus.Draft,
            "Only Draft campaigns can be submitted for review.");

    // PendingReview -> Live
    public static void EnsureCanApprove(CampaignStatus current) =>
        Ensure(current, CampaignStatus.PendingReview,
            "Only PendingReview campaigns can be approved.");

    // PendingReview -> Rejected
    public static void EnsureCanReject(CampaignStatus current) =>
        Ensure(current, CampaignStatus.PendingReview,
            "Only PendingReview campaigns can be rejected.");

    // Rejected -> PendingReview
    public static void EnsureCanResubmit(CampaignStatus current) =>
        Ensure(current, CampaignStatus.Rejected,
            "Only Rejected campaigns can be resubmitted.");

    // Live -> Cancelled
    public static void EnsureCanCancel(CampaignStatus current) =>
        Ensure(current, CampaignStatus.Live,
            "Only Live campaigns can be cancelled.");

    // Edit the campaign or its reward tiers
    public static void EnsureEditable(CampaignStatus current)
    {
        if (IsEditable(current))
            return;

        throw new BadRequestException(
            Describe("Only Draft or Rejected campaigns can be edited.", current));
    }

    private static void Ensure(
        CampaignStatus current,
        CampaignStatus required,
        string rule)
    {
        if (current != required)
            throw new BadRequestException(Describe(rule, current));
    }

    private static string Describe(string rule, CampaignStatus current) =>
        IsFinal(current)
            ? $"{rule} This campaign is {current}, which is a final status."
            : $"{rule} Current status: {current}.";
}

