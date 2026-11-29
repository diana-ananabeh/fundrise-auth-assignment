using FluentValidation;
using FundRise.Core.Constants;
using FundRise.Core.DTOs.Users;

namespace FundRise.Core.Validators;

public class AssignRoleRequestValidator
    : AbstractValidator<AssignRoleRequest>
{
    public AssignRoleRequestValidator()
    {
        RuleFor(x => x.Role)
            .Cascade(CascadeMode.Stop)
            .NotEmpty()
            .WithMessage("Role is required.")
            .Must(role =>
                role == Roles.Admin ||
                role == Roles.CampaignOwner ||
                role == Roles.Backer)
            .WithMessage(
                "Role must be Admin, CampaignOwner, or Backer.");
    }
}