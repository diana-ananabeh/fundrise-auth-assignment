using FundRise.Core.DTOs;

namespace FundRise.Core.Service;

public interface ICategoryService
{
    Task<List<CategoryResponse>> GetAllAsync();

    Task<CategoryResponse?> GetByIdAsync(int id);

    Task<CategoryResponse> CreateAsync(CreateCategoryRequest request);

    Task<CategoryResponse> UpdateAsync(int id, UpdateCategoryRequest request);

    Task DeleteAsync(int id);
}