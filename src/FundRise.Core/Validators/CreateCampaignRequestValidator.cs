using FluentValidation;
using FundRise.Core.DTOs.Campaigns;

namespace FundRise.Core.Validators;

public class CreateCampaignRequestValidator
    : AbstractValidator<CreateCampaignRequest>
{
    public CreateCampaignRequestValidator()
    {
        RuleFor(x => x.Title)
            .NotEmpty()
            .WithMessage("Campaign title is required.")
            .MaximumLength(200)
            .WithMessage("Campaign title cannot exceed 200 characters.");

        RuleFor(x => x.Summary)
            .NotEmpty()
            .WithMessage("Campaign summary is required.")
            .MaximumLength(500)
            .WithMessage("Campaign summary cannot exceed 500 characters.");

        RuleFor(x => x.Story)
            .NotEmpty()
            .WithMessage("Campaign story is required.");

        RuleFor(x => x.CategoryId)
            .GreaterThan(0)
            .WithMessage("Category ID must be greater than zero.");

        RuleFor(x => x.Goal)
            .GreaterThan(0)
            .WithMessage("Campaign goal must be greater than zero.")
            .PrecisionScale(18, 2, true)
            .WithMessage("Campaign goal must have a valid monetary format.");

        RuleFor(x => x.DurationDays)
            .InclusiveBetween(7, 60)
            .WithMessage("Campaign duration must be between 7 and 60 days.");

        RuleFor(x => x.CoverImageUrl)
            .MaximumLength(500)
            .WithMessage("Cover image URL cannot exceed 500 characters.");
    }
}
