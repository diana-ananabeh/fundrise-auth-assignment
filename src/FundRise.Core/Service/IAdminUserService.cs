using FundRise.Core.DTOs.Users;

namespace FundRise.Core.Service;

public interface IAdminUserService
{
    Task<List<AdminUserResponse>> GetAllAsync(
        string? search = null);

    Task<AdminUserResponse> AssignRoleAsync(
        int id, AssignRoleRequest request);

    Task<AdminUserResponse> DeactivateAsync(int id);
}