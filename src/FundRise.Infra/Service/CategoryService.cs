using FundRise.Core.DTOs;
using FundRise.Core.Entities;
using FundRise.Core.Exceptions;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Core.Service;

namespace FundRise.Infra.Service;

public class CategoryService(
    ICategoryRepository repository,
    ICurrentUser currentUser,
    IAuditLogger auditLogger,
    IAuditTransaction auditTransaction) : ICategoryService
{
    public async Task<List<CategoryResponse>> GetAllAsync()
    {
        var categories = await repository.GetAllAsync();

        return categories
            .Select(c => new CategoryResponse(c.Id, c.Name))
            .ToList();
    }

    public async Task<CategoryResponse?> GetByIdAsync(int id)
    {
        var category = await repository.GetByIdAsync(id);

        if (category is null)
            return null;

        return new CategoryResponse(category.Id, category.Name);
    }

    public async Task<CategoryResponse> CreateAsync(CreateCategoryRequest request)
    {
        var name = ValidateName(request.Name);

        if (await repository.ExistsByNameAsync(name))
            throw new ConflictException("A category with this name already exists.");

        var category = new Category
        {
            Name = name
        };

        await auditTransaction.ExecuteAsync(async () =>
        {
            await repository.AddAsync(category);

            await auditLogger.LogAsync(
                userId: currentUser.Id,
                action: "CategoryCreated",
                entityType: "Category",
                entityId: category.Id,
                details: $"Category created: {category.Name}");
        });

        return new CategoryResponse(category.Id, category.Name);
    }

    public async Task<CategoryResponse> UpdateAsync(int id, UpdateCategoryRequest request)
    {
        var category = await repository.GetByIdAsync(id);

        if (category is null)
            throw new NotFoundException("Category not found.");

        var name = ValidateName(request.Name);

        if (await repository.ExistsByNameAsync(name, id))
            throw new ConflictException("A category with this name already exists.");

        var oldName = category.Name;

        category.Name = name;

        await auditTransaction.ExecuteAsync(async () =>
        {
            await repository.UpdateAsync(category);

            if (oldName != category.Name)
            {
                await auditLogger.LogAsync(
                    userId: currentUser.Id,
                    action: "CategoryUpdated",
                    entityType: "Category",
                    entityId: category.Id,
                    details: $"Category name changed from {oldName} to {category.Name}");
            }
        });

        return new CategoryResponse(category.Id, category.Name);
    }

    public async Task DeleteAsync(int id)
    {
        var category = await repository.GetByIdAsync(id);

        if (category is null)
            throw new NotFoundException("Category not found.");

        if (await repository.HasCampaignsAsync(id))
            throw new ConflictException("Cannot delete a category that has campaigns.");

        var categoryName = category.Name;

        await auditTransaction.ExecuteAsync(async () =>
        {
            await repository.DeleteAsync(category);

            await auditLogger.LogAsync(
                userId: currentUser.Id,
                action: "CategoryDeleted",
                entityType: "Category",
                entityId: id,
                details: $"Category deleted: {categoryName}");
        });
    }

    private static string ValidateName(string name)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new BadRequestException("Category name is required.");

        name = name.Trim();

        if (name.Length > 100)
            throw new BadRequestException("Category name cannot exceed 100 characters.");

        return name;
    }
}
