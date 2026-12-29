using System;
using System.Collections.Generic;
using System.Text;

namespace FundRise.Core.DTOs.Auth;

public record RegisterResponse(
    int Id,
    string FullName,
    string Email,
    string PhoneNumber,
    string Role,
    DateTime CreatedAt
);
