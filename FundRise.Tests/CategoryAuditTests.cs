using FundRise.Core.Constants;
using FundRise.Core.DTOs;
using FundRise.Core.Entities;
using FundRise.Core.Exceptions;
using FundRise.Core.Security;
using FundRise.Infra.Data;
using FundRise.Infra.Repository;
using FundRise.Infra.Service;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace FundRise.Tests;

public class CategoryAuditTests
{
    private static AppDbContext CreateDatabase()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        return new AppDbContext(options);
    }

    private static CategoryService CreateService(AppDbContext db)
    {
        return new CategoryService(
            new CategoryRepository(db),
            new FakeCurrentUser(),
            new AuditLogger(db),
            new FakeAuditTransaction());
    }

    [Fact]
    public async Task CreateCategory_CreatesAuditLog()
    {
        await using var db = CreateDatabase();
        var service = CreateService(db);

        var category = await service.CreateAsync(
            new CreateCategoryRequest("Technology"));

        db.ChangeTracker.Clear();

        var log = await db.AuditLogs.SingleAsync();

        Assert.Equal(1, log.UserId);
        Assert.Equal("CategoryCreated", log.Action);
        Assert.Equal("Category", log.EntityType);
        Assert.Equal(category.Id, log.EntityId);
        Assert.Equal("Category created: Technology", log.Details);
    }

    [Fact]
    public async Task UpdateCategory_CreatesAuditLog()
    {
        await using var db = CreateDatabase();

        db.Categories.Add(new Category
        {
            Id = 10,
            Name = "Technology"
        });

        await db.SaveChangesAsync();

        var service = CreateService(db);

        await service.UpdateAsync(
            10, new UpdateCategoryRequest("Education"));

        db.ChangeTracker.Clear();

        var log = await db.AuditLogs.SingleAsync();

        Assert.Equal(1, log.UserId);
        Assert.Equal("CategoryUpdated", log.Action);
        Assert.Equal("Category", log.EntityType);
        Assert.Equal(10, log.EntityId);
        Assert.Equal(
            "Category name changed from Technology to Education",
            log.Details);
    }

    [Fact]
    public async Task DeleteCategory_CreatesAuditLog()
    {
        await using var db = CreateDatabase();

        db.Categories.Add(new Category
        {
            Id = 10,
            Name = "Technology"
        });

        await db.SaveChangesAsync();

        var service = CreateService(db);

        await service.DeleteAsync(10);

        db.ChangeTracker.Clear();

        var log = await db.AuditLogs.SingleAsync();

        Assert.Equal(1, log.UserId);
        Assert.Equal("CategoryDeleted", log.Action);
        Assert.Equal("Category", log.EntityType);
        Assert.Equal(10, log.EntityId);
        Assert.Equal("Category deleted: Technology", log.Details);
        Assert.Empty(await db.Categories.ToListAsync());
    }

    [Fact]
    public async Task CreateDuplicateCategory_DoesNotCreateAuditLog()
    {
        await using var db = CreateDatabase();

        db.Categories.Add(new Category
        {
            Name = "Technology"
        });

        await db.SaveChangesAsync();

        var service = CreateService(db);

        await Assert.ThrowsAsync<ConflictException>(
            () => service.CreateAsync(
                new CreateCategoryRequest("Technology")));

        Assert.Empty(await db.AuditLogs.ToListAsync());
    }

    [Fact]
    public async Task UpdateMissingCategory_DoesNotCreateAuditLog()
    {
        await using var db = CreateDatabase();
        var service = CreateService(db);

        await Assert.ThrowsAsync<NotFoundException>(
            () => service.UpdateAsync(
                999, new UpdateCategoryRequest("Education")));

        Assert.Empty(await db.AuditLogs.ToListAsync());
    }

    [Fact]
    public async Task DeleteMissingCategory_DoesNotCreateAuditLog()
    {
        await using var db = CreateDatabase();
        var service = CreateService(db);

        await Assert.ThrowsAsync<NotFoundException>(
            () => service.DeleteAsync(999));

        Assert.Empty(await db.AuditLogs.ToListAsync());
    }

    [Fact]
    public async Task UpdateSameName_DoesNotCreateAuditLog()
    {
        await using var db = CreateDatabase();

        db.Categories.Add(new Category
        {
            Id = 10,
            Name = "Technology"
        });

        await db.SaveChangesAsync();

        var service = CreateService(db);

        await service.UpdateAsync(
            10, new UpdateCategoryRequest("Technology"));

        Assert.Empty(await db.AuditLogs.ToListAsync());
    }

    [Fact]
    public async Task CreateInvalidCategory_DoesNotCreateAuditLog()
    {
        await using var db = CreateDatabase();
        var service = CreateService(db);

        await Assert.ThrowsAsync<BadRequestException>(
            () => service.CreateAsync(
                new CreateCategoryRequest(" ")));

        Assert.Empty(await db.AuditLogs.ToListAsync());
    }

    [Fact]
    public async Task ReadCategories_DoesNotCreateAuditLog()
    {
        await using var db = CreateDatabase();
        var service = CreateService(db);

        await service.GetAllAsync();
        await service.GetByIdAsync(999);

        Assert.Empty(await db.AuditLogs.ToListAsync());
    }

    private class FakeCurrentUser : ICurrentUser
    {
        public int Id => 1;
        public string Email => "admin@example.com";
        public string Role => Roles.Admin;
        public bool IsAuthenticated => true;

        public bool IsInRole(string role)
        {
            return Role == role;
        }
    }
}
