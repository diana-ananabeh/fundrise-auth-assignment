using FundRise.Core.Entities;

namespace FundRise.Core.Repository;

public interface IRoleRepository
{
    Task<Role?> GetByNameAsync(string name);
}