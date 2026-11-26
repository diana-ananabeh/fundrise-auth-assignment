using FluentValidation;
using FundRise.Core.DTOs.Payments;

namespace FundRise.Core.Validators;

public class CreatePledgeRequestValidator 
    : AbstractValidator<CreatePledgeRequest>
{
    public CreatePledgeRequestValidator()
    {
        RuleFor(x => x.CampaignId)
            .GreaterThan(0)
            .WithMessage("Campaign ID must be greater than zero.");

        RuleFor(x => x.Amount)
            .GreaterThan(0)
            .WithMessage("Amount must be greater than zero.")
            .PrecisionScale(18, 2, true)
            .WithMessage("Amount must have a valid monetary format.");

        RuleFor(x => x.RewardTierId)
            .GreaterThan(0)
            .When(x => x.RewardTierId.HasValue)
            .WithMessage("Reward tier ID must be greater than zero.");
    }
}
