using FundRise.Core.DTOs.Auth;
using FundRise.Core.Entities;
using FundRise.Core.DTOs.Profile;
using FundRise.Core.DTOs.Users;

namespace FundRise.Core.Mappings;

public static class UserMappings
{
    public static RegisterResponse ToRegisterResponse(
        this User user,
        string roleName)
    {
        return new RegisterResponse(
            user.Id,
            user.FullName,
            user.Email,
            user.PhoneNumber,
            roleName,
            user.CreatedAt
        );
    }

    public static ProfileResponse ToProfileResponse(
    this User user,
    string roleName)
    {
        return new ProfileResponse(
            user.Id,
            user.FullName,
            user.Email,
            user.PhoneNumber,
            user.PhotoUrl,
            roleName,
            user.CreatedAt
        );
    }
    public static AdminUserResponse ToAdminUserResponse(
    this User user, string roleName)
    {
        return new AdminUserResponse(
            user.Id,
            user.FullName,
            user.Email,
            user.PhoneNumber,
            user.PhotoUrl,
            roleName,
            user.IsActive,
            user.OwnerRoleGrantedAt,
            user.CreatedAt
        );
    }
}