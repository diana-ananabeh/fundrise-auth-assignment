using FundRise.Core.Constants;
using FundRise.Core.Entities;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Infra.Data.Seed;

public static class AppDbSeeder
{
    public const string AdminEmail = "admin@fundrise.local";
    public const string AdminPassword = "Admin@12345";

    private static readonly string[] CategoryNames =
    [
        "Community",
        "Education",
        "Health",
        "Environment",
        "Technology"
    ];

    public static async Task SeedAsync(AppDbContext db, CancellationToken cancellationToken = default)
    {
        await SeedRolesAsync(db, cancellationToken);
        await SeedAdminAsync(db, cancellationToken);
        await SeedCategoriesAsync(db, cancellationToken);
    }

    private static async Task SeedRolesAsync(AppDbContext db, CancellationToken cancellationToken)
    {
        var required =
            new[] { Roles.Admin, Roles.CampaignOwner, Roles.Backer };

        var existing = await db.Roles
            .Select(r => r.Name)
            .ToListAsync(cancellationToken);

        var missing = required
            .Except(existing, StringComparer.Ordinal)
            .Select(name => new Role { Name = name })
            .ToList();

        if (missing.Count == 0)
            return;

        db.Roles.AddRange(missing);
        await db.SaveChangesAsync(cancellationToken);
    }

    private static async Task SeedAdminAsync(AppDbContext db, CancellationToken cancellationToken)
    {
        var email = AdminEmail.ToLowerInvariant();

        if (await db.Users.AnyAsync(u => u.Email == email, cancellationToken))
            return;

        var adminRoleId = await db.Roles
            .Where(r => r.Name == Roles.Admin)
            .Select(r => r.Id)
            .SingleAsync(cancellationToken);

        db.Users.Add(new User
        {
            RoleId = adminRoleId,
            FullName = "FundRise Admin",
            Email = email,
            PhoneNumber =  "0790000000",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(AdminPassword),
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        });

        await db.SaveChangesAsync(cancellationToken);
    }

    private static async Task SeedCategoriesAsync(AppDbContext db, CancellationToken cancellationToken)
    {
        var existing = await db.Categories
            .Select(c => c.Name)
            .ToListAsync(cancellationToken);

        var missing = CategoryNames
            .Except(existing, StringComparer.Ordinal)
            .Select(name => new Category { Name = name })
            .ToList();

        if (missing.Count == 0)
            return;

        db.Categories.AddRange(missing);
        await db.SaveChangesAsync(cancellationToken);
    }
}