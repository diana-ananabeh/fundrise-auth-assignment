using FluentValidation;
using FundRise.Core.Constants;
using FundRise.Core.DTOs.Campaigns;
using FundRise.Core.Enums;

namespace FundRise.Core.Validators;

public class CampaignListRequestValidator : AbstractValidator<CampaignListRequest>
{
    public CampaignListRequestValidator()
    {
        // Trim first, then check length (Omar review)
        RuleFor(x => x.Search)
            .Must(s => string.IsNullOrWhiteSpace(s) || s.Trim().Length <= CampaignListRules.MaxSearchLength)
            .WithMessage($"Search text cannot exceed {CampaignListRules.MaxSearchLength} characters.");

        RuleFor(x => x.CategoryId)
            .GreaterThan(0)
            .WithMessage("Category ID must be greater than zero.");

        // Brief section 2: the public list only shows Live, Successful and Failed campaigns.
        // Asking for any other status is a wrong request (400), not an empty page.
        RuleFor(x => x.Status)
            .Must(status => status is CampaignStatus.Live
                                   or CampaignStatus.Successful
                                   or CampaignStatus.Failed)
            .When(x => x.Status.HasValue)
            .WithMessage("Status must be Live, Successful or Failed.");

        RuleFor(x => x.Sort)
            .IsInEnum()
            .WithMessage("Sort must be Newest, MostFunded or EndingSoon.");
    }
}