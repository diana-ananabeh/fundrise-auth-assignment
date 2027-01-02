using System;
using System.Collections.Generic;
using System.Text;

namespace FundRise.Core.DTOs.Auth;

public record RegisterRequest(
    string FullName,
    string Email,
    string PhoneNumber,
    string Password,
    string? Role = null
);
