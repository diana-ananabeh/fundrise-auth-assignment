using FundRise.Core.Entities;
using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Users;

namespace FundRise.Core.Repository;

public interface IUserRepository
{
    Task<bool> EmailExistsAsync(string email);

    Task<User?> GetByEmailAsync(string email);

    Task<User?> GetByIdAsync(int id);

    Task<PagedResult<AdminUserResponse>> GetAllAsync(
     string? search,
     int page,
     int pageSize);

    Task AddAsync(User user);

    Task UpdateAsync(User user);
}