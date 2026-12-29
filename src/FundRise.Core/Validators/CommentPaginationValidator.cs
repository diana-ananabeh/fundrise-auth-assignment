using FluentValidation;
using FundRise.Core.DTOs.Comments;

namespace FundRise.Core.Validators;

public class CommentPaginationValidator
    : AbstractValidator<CommentPaginationRequest>
{
    public CommentPaginationValidator()
    {
        RuleFor(x => x.Page)
            .GreaterThanOrEqualTo(1)
            .WithMessage("Page must be at least 1.");

        RuleFor(x => x.PageSize)
            .InclusiveBetween(1, 50)
            .WithMessage("PageSize must be between 1 and 50.");
    }
}