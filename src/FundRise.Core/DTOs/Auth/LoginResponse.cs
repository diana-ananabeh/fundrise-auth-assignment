using System;

namespace FundRise.Core.DTOs.Auth;

public record LoginResponse(
    int Id,
    string FullName,
    string Email,
    string Role,
    string Token,
    DateTime ExpiresAt
);