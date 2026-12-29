using System;
using System.Collections.Generic;
using System.Text;

namespace FundRise.Core.DTOs.Profile;

public record ProfileResponse(
    int Id,
    string FullName,
    string Email,
    string PhoneNumber,
    string? PhotoUrl,
    string Role,
    DateTime CreatedAt
);