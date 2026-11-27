using FundRise.Core.Entities;
using FundRise.Core.Exceptions;
using FundRise.Core.Repository;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace FundRise.Infra.Repository;

public class UserRepository(AppDbContext db) : IUserRepository
{
    public async Task<bool> EmailExistsAsync(string email)
    {
        return await db.Users
            .AnyAsync(u => u.Email == email);
    }

    public async Task<User?> GetByEmailAsync(string email)
    {
        return await db.Users
            .AsNoTracking()
            .Include(u => u.Role)
            .FirstOrDefaultAsync(u => u.Email == email);
    }

    public async Task<User?> GetByIdAsync(int id)
    {
        return await db.Users
            .Include(u => u.Role)
            .FirstOrDefaultAsync(u => u.Id == id);
    }

    public async Task AddAsync(User user)
    {
        db.Users.Add(user);

        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException ex) when (
            ex.InnerException is PostgresException pg &&
            pg.SqlState == PostgresErrorCodes.UniqueViolation)
        {
            throw new ConflictException("Email already exists.");
        }
    }

    public async Task UpdateAsync(User user)
    {
        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException ex) when (
            ex.InnerException is PostgresException pg &&
            pg.SqlState == PostgresErrorCodes.UniqueViolation)
        {
            throw new ConflictException("Email already exists.");
        }
    }
}