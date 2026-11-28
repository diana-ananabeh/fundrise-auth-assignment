using System.Text;
using FluentValidation;
using FundRise.Core.DTOs.Auth;

namespace FundRise.Core.Validators;

public class LoginRequestValidator
    : AbstractValidator<LoginRequest>
{
    public LoginRequestValidator()
    {
        RuleFor(x => x.Email)
            .Cascade(CascadeMode.Stop)
            .NotEmpty()
            .EmailAddress()
            .MaximumLength(256);

        RuleFor(x => x.Password)
            .Cascade(CascadeMode.Stop)
            .NotEmpty()
            .Must(password =>
                Encoding.UTF8.GetByteCount(password) <= 72)
            .WithMessage("Password must not exceed 72 bytes.");
    }
}