using System.Text;
using FluentValidation;
using FundRise.Core.DTOs.Auth;


namespace FundRise.Core.Validators;

public class RegisterRequestValidator
    : AbstractValidator<RegisterRequest>
{
    public RegisterRequestValidator()
    {
        RuleFor(x => x.FullName)
            .NotEmpty()
            .MaximumLength(150);

        RuleFor(x => x.Email)
            .NotEmpty()
            .EmailAddress()
            .MaximumLength(256);

        RuleFor(x => x.PhoneNumber)
        .Cascade(CascadeMode.Stop)
         .NotEmpty()
          .WithMessage("Phone number is required.")
            .Matches(@"\A(?:07[0-9]{8}|\+9627[0-9]{8}|07[0-9]-[0-9]{3}-[0-9]{4})\z")
             .WithMessage("Invalid phone number format.");

        RuleFor(x => x.Password)
            .Cascade(CascadeMode.Stop)
            .NotEmpty()
            .MinimumLength(8)
            .Must(password =>
                Encoding.UTF8.GetByteCount(password) <= 72)
            .WithMessage("Password must not exceed 72 bytes.");

        RuleFor(x => x.Role)
            .Must(role =>
                string.IsNullOrWhiteSpace(role) ||
                role.Trim() == "Backer" ||
                role.Trim() == "CampaignOwner")
            .WithMessage("Role must be either Backer or CampaignOwner.");
    }
}