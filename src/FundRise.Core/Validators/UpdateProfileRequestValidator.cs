using System;
using System.Collections.Generic;
using System.Text;

using FluentValidation;
using FundRise.Core.DTOs.Profile;

namespace FundRise.Core.Validators;

public class UpdateProfileRequestValidator
    : AbstractValidator<UpdateProfileRequest>
{
    public UpdateProfileRequestValidator()
    {
        RuleFor(x => x.FullName)
            .Cascade(CascadeMode.Stop)
            .NotEmpty()
            .MaximumLength(150);

        RuleFor(x => x.PhoneNumber)
            .Cascade(CascadeMode.Stop)
            .NotEmpty()
            .WithMessage("Phone number is required.")
            .MaximumLength(30)
            .Matches(@"\A(?:07[0-9]{8}|\+9627[0-9]{8}|07[0-9]-[0-9]{3}-[0-9]{4})\z")
            .WithMessage("Invalid phone number format.");
    }
}