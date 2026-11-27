using System;
using System.Collections.Generic;
using System.Text;

namespace FundRise.Core.DTOs.Auth;

public record OwnerUpgradeResponse(
    int Id,
    string Role,
    DateTime OwnerRoleGrantedAt,
    string Token,
    DateTime ExpiresAt
);
