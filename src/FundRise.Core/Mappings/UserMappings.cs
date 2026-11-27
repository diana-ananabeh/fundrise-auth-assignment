using FundRise.Core.DTOs.Auth;
using FundRise.Core.Entities;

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
}