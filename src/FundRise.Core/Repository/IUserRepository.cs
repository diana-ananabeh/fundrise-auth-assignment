using FundRise.Core.Entities;

namespace FundRise.Core.Repository;

public interface IUserRepository
{
    Task<bool> EmailExistsAsync(string email);

    Task<User?> GetByEmailAsync(string email);

    Task<User?> GetByIdAsync(int id);

    Task<List<User>> GetAllAsync(string? search = null);

    Task AddAsync(User user);

    Task UpdateAsync(User user);
}