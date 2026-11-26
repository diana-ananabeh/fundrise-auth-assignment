
using FluentValidation;
using FundRise.Core.DTOs.RewardTiers;

namespace FundRise.Core.Validators;

public class CreateRewardTierRequestValidator
    : AbstractValidator<CreateRewardTierRequest>
{
    public CreateRewardTierRequestValidator()
    {
        RuleFor(x => x.Title)
            .NotEmpty()
            .WithMessage("Reward tier title is required.");

        RuleFor(x => x.Description)
            .NotEmpty()
            .WithMessage("Reward tier description is required.");

        RuleFor(x => x.MinAmount)
            .GreaterThan(0)
            .WithMessage("Minimum amount must be greater than zero.");

        RuleFor(x => x.Limit)
            .GreaterThan(0)
            .When(x => x.Limit.HasValue)
            .WithMessage("Limit must be greater than zero.");
    }
}
