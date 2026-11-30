using System;
using System.Collections.Generic;
using System.Text;

namespace FundRise.Core.DTOs.Profile;

public record UpdateProfileRequest(
    string FullName,
    string PhoneNumber
);