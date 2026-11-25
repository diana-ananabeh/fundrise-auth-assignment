using FundRise.Core.Entities;
using FundRise.Core.Repository;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;

namespace FundRise.Infra.Repository;

public class CategoryRepository(AppDbContext db) : ICategoryRepository
{
    public async Task<List<Category>> GetAllAsync()
    {
        return await db.Categories
            .AsNoTracking()
            .ToListAsync();
    }

    public async Task<Category?> GetByIdAsync(int id)
    {
        return await db.Categories
            .FirstOrDefaultAsync(c => c.Id == id);
    }

    public async Task AddAsync(Category category)
    {
        await db.Categories.AddAsync(category);
        await db.SaveChangesAsync();
    }

    public async Task UpdateAsync(Category category)
    {
        db.Categories.Update(category);
        await db.SaveChangesAsync();
    }

    public async Task DeleteAsync(Category category)
    {
        db.Categories.Remove(category);
        await db.SaveChangesAsync();
    }

    public async Task<bool> HasCampaignsAsync(int categoryId)
    {
        return await db.Campaigns
            .AnyAsync(c => c.CategoryId == categoryId);
    }

    public async Task<bool> ExistsByNameAsync(string name, int? excludeId = null)
    {
        return await db.Categories.AnyAsync(c =>
            c.Name == name &&
            (excludeId == null || c.Id != excludeId));
    }
}