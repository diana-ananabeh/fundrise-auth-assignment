using System;
using System.Collections.Generic;
using System.Text;

namespace FundRise.Core.DTOs.Users;

public record AdminUserResponse(
    int Id,
    string FullName,
    string Email,
    string PhoneNumber,
    string? PhotoUrl,
    string Role,
    bool IsActive,
    DateTime? OwnerRoleGrantedAt,
    DateTime CreatedAt
);