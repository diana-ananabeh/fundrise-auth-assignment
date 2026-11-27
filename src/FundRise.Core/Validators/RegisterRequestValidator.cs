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
            .NotEmpty()
            .MaximumLength(30)
            .Matches(@"^\+?[0-9\s\-()]+$");

        RuleFor(x => x.Password)
            .Cascade(CascadeMode.Stop)
            .NotEmpty()
            .MinimumLength(8)
            .Must(password =>
                Encoding.UTF8.GetByteCount(password) <= 72)
            .WithMessage("Password must not exceed 72 bytes.");
    }
}