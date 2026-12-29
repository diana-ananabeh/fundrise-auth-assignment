using FundRise.Core.Entities;
using FundRise.Core.Repository;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Infra.Repository;

public class RoleRepository(AppDbContext db) : IRoleRepository
{
    public async Task<Role?> GetByNameAsync(string name)
    {
        return await db.Roles
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.Name == name);
    }
}