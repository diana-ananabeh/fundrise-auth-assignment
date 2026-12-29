using FluentValidation;
using FundRise.Core.DTOs.Audit;

namespace FundRise.Core.Validators;

public class AuditLogFilterValidator : AbstractValidator<AuditLogFilterDto>
{
    public AuditLogFilterValidator()
    {
        RuleFor(x => x.UserId)
            .GreaterThan(0)
            .When(x => x.UserId.HasValue)
            .WithMessage("UserId must be greater than 0.");

        RuleFor(x => x.Page)
            .GreaterThanOrEqualTo(1)
            .WithMessage("Page must be at least 1.");

        RuleFor(x => x.PageSize)
            .InclusiveBetween(1, 50)
            .WithMessage("PageSize must be between 1 and 50.");

        RuleFor(x => x.Action)
            .MaximumLength(100)
            .When(x => !string.IsNullOrWhiteSpace(x.Action));

        RuleFor(x => x)
            .Must(x => !x.From.HasValue || !x.To.HasValue || ToUtc(x.From.Value) <= ToUtc(x.To.Value))
            .WithMessage("'From' date must be earlier than or equal to 'To' date.");
    }

    private static DateTime ToUtc(DateTime value) => value.Kind switch
    {
        DateTimeKind.Utc => value,
        DateTimeKind.Local => value.ToUniversalTime(),
        _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
    };
}
