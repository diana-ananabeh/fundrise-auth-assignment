using FundRise.Core.Entities;
using FundRise.Core.Exceptions;
using FundRise.Core.Repository;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;
using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Users;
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
    public async Task<PagedResult<AdminUserResponse>> GetAllAsync(
     string? search,
     int page,
     int pageSize)
    {
        var query = db.Users.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var keyword = search.Trim()
                .Replace("\\", "\\\\")
                .Replace("%", "\\%")
                .Replace("_", "\\_");

            var pattern = $"%{keyword}%";

            query = query.Where(u =>
                EF.Functions.ILike(u.FullName, pattern, "\\") ||
                EF.Functions.ILike(u.Email, pattern, "\\"));
        }

        var total = await query.CountAsync();

        var offset = (long)(page - 1) * pageSize;

        if (offset >= total)
        {
            return new PagedResult<AdminUserResponse>(
                [], total, page, pageSize);
        }

        var items = await query
            .OrderBy(u => u.Id)
            .Skip((int)offset)
            .Take(pageSize)
            .Select(u => new AdminUserResponse(
                u.Id,
                u.FullName,
                u.Email,
                u.PhoneNumber,
                u.PhotoUrl,
                u.Role!.Name,
                u.IsActive,
                u.OwnerRoleGrantedAt,
                u.CreatedAt))
            .ToListAsync();

        return new PagedResult<AdminUserResponse>(
            items, total, page, pageSize);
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