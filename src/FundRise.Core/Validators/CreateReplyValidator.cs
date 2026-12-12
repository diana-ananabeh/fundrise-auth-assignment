using FluentValidation;
using FundRise.Core.DTOs.Comments;

namespace FundRise.Core.Validators;

public class CreateReplyValidator
    : AbstractValidator<CreateReplyRequest>
{
    public CreateReplyValidator()
    {
        RuleFor(x => x.Text)
            .Cascade(CascadeMode.Stop)
            .NotEmpty()
            .WithMessage("Reply text is required.")
            .MaximumLength(1000)
            .WithMessage(
                "Reply text must not exceed 1000 characters.");
    }
}
