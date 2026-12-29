using FluentValidation;
using FundRise.Core.DTOs.Campaigns;

namespace FundRise.Core.Validators;

public class RejectCampaignRequestValidator
    : AbstractValidator<RejectCampaignRequest>
{
    public RejectCampaignRequestValidator()
    {
        // NotEmpty also rejects a reason that is only spaces
        RuleFor(x => x.Reason)
            .NotEmpty()
            .WithMessage("Rejection reason is required.");

        // The service saves the trimmed reason, so the length is checked on the trimmed text
        RuleFor(x => x.Reason)
            .Must(reason => reason.Trim().Length <= 1000)
            .When(x => !string.IsNullOrWhiteSpace(x.Reason))
            .WithMessage("Rejection reason cannot exceed 1000 characters.");
    }
}
