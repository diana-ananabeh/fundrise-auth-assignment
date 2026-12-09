using FluentValidation;
using FundRise.Core.DTOs.Comments;

namespace FundRise.Core.Validators;

public class CreateCommentValidator
    : AbstractValidator<CreateCommentRequest>
{
    public CreateCommentValidator()
    {
        RuleFor(x => x.Text)
            .Cascade(CascadeMode.Stop)
            .NotEmpty()
            .WithMessage("Comment text is required.")
            .MaximumLength(1000)
            .WithMessage(
                "Comment text must not exceed 1000 characters.");

        RuleFor(x => x.ParentId)
            .GreaterThan(0)
            .When(x => x.ParentId.HasValue)
            .WithMessage("Parent comment ID must be positive.");
    }
}
