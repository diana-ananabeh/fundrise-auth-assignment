using FundRise.Core.DTOs.Users;
using FundRise.Core.DTOs;

namespace FundRise.Core.Service;

public interface IAdminUserService
{
    Task<PagedResult<AdminUserResponse>> GetAllAsync(
    string? search = null,
    int page = 1,
    int pageSize = 10);

    Task<AdminUserResponse> AssignRoleAsync(
        int id, AssignRoleRequest request);

    Task<AdminUserResponse> DeactivateAsync(int id);
}