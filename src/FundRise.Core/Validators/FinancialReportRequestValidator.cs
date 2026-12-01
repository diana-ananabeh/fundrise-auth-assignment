using FluentValidation;
using FundRise.Core.DTOs.Reports;

namespace FundRise.Core.Validators;

public class FinancialReportRequestValidator
    : AbstractValidator<FinancialReportRequest>
{
    public FinancialReportRequestValidator()
    {
        RuleFor(x => x.StartDate)
            .NotNull()
            .WithMessage("Start date is required.");

        RuleFor(x => x.EndDate)
            .NotNull()
            .WithMessage("End date is required.");

        RuleFor(x => x.EndDate)
            .Must((request, endDate) =>
                endDate!.Value >= request.StartDate!.Value)
            .When(x => x.StartDate.HasValue &&
                       x.EndDate.HasValue)
            .WithMessage(
                "End date must be on or after start date.");

        RuleFor(x => x.EndDate)
            .Must(endDate =>
                endDate!.Value < DateOnly.MaxValue)
            .When(x => x.EndDate.HasValue)
            .WithMessage("End date is out of range.");
    }
}