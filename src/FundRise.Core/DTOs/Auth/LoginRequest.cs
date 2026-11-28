using System;
using System.Collections.Generic;
using System.Text;

namespace FundRise.Core.DTOs.Auth;

public record LoginRequest(
    string Email,
    string Password
);