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
    public async Task<List<User>> GetAllAsync(string? search = null)
    {
        var query = db.Users
            .AsNoTracking()
            .Include(u => u.Role)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var keyword = search.Trim();

            query = query.Where(u =>
                EF.Functions.ILike(u.FullName, $"%{keyword}%") ||
                EF.Functions.ILike(u.Email, $"%{keyword}%"));
        }

        return await query
            .OrderBy(u => u.Id)
            .ToListAsync();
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