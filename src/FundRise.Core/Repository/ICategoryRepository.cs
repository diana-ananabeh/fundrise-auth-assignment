using FundRise.Core.Entities;

namespace FundRise.Core.Repository;

public interface ICategoryRepository
{
    Task<List<Category>> GetAllAsync();

    Task<Category?> GetByIdAsync(int id);

    Task AddAsync(Category category);

    Task UpdateAsync(Category category);

    Task DeleteAsync(Category category);

    Task<bool> HasCampaignsAsync(int categoryId);

    Task<bool> ExistsByNameAsync(string name, int? excludeId = null);
}