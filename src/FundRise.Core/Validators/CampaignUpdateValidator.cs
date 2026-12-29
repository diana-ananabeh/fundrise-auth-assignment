using FluentValidation;
using FundRise.Core.DTOs.CampaignUpdates;

namespace FundRise.Core.Validators;

public class CreateCampaignUpdateValidator : AbstractValidator<CreateCampaignUpdateRequest>
{
    public CreateCampaignUpdateValidator()
    {
        RuleFor(x => x.Title)
            .NotEmpty().WithMessage("Title is required.")
            .MaximumLength(200).WithMessage("Title cannot exceed 200 characters.");

        RuleFor(x => x.Text)
            .NotEmpty().WithMessage("Text is required.");

        RuleFor(x => x.ImageUrl)
            .MaximumLength(500).WithMessage("ImageUrl cannot exceed 500 characters.")
            .When(x => !string.IsNullOrWhiteSpace(x.ImageUrl));
    }
}