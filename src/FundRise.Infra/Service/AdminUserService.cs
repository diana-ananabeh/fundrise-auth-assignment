using FluentValidation;
using FundRise.Core.Constants;
using FundRise.Core.DTOs.Users;
using FundRise.Core.Entities;
using FundRise.Core.Exceptions;
using FundRise.Core.Mappings;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Core.Service;

namespace FundRise.Infra.Service;

public class AdminUserService(
    IUserRepository userRepository,
    IRoleRepository roleRepository,
    ICurrentUser currentUser,
    IValidator<AssignRoleRequest> roleValidator)
    : IAdminUserService
{
    public async Task<List<AdminUserResponse>> GetAllAsync(
        string? search = null)
    {
        await EnsureAdminAsync();

        var users = await userRepository.GetAllAsync(search);

        return users
            .Select(user => user.ToAdminUserResponse(
                user.Role!.Name))
            .ToList();
    }

    public async Task<AdminUserResponse> AssignRoleAsync(
        int id, AssignRoleRequest request)
    {
        await EnsureAdminAsync();

        await roleValidator.ValidateAndThrowAsync(request);

        var user = await GetUserAsync(id);

        if (user.Id == currentUser.Id &&
            request.Role != Roles.Admin)
        {
            throw new ForbiddenException(
                "You cannot remove your own Admin role.");
        }

        var role = await roleRepository
            .GetByNameAsync(request.Role);

        if (role is null)
        {
            throw new NotFoundException("Role not found.");
        }

        if (user.RoleId == role.Id)
        {
            return user.ToAdminUserResponse(role.Name);
        }

        user.RoleId = role.Id;

        if (role.Name == Roles.CampaignOwner)
        {
            user.OwnerRoleGrantedAt = DateTime.UtcNow;
        }

        await userRepository.UpdateAsync(user);

        return user.ToAdminUserResponse(role.Name);
    }

    public async Task<AdminUserResponse> DeactivateAsync(int id)
    {
        await EnsureAdminAsync();

        var user = await GetUserAsync(id);

        if (user.Id == currentUser.Id)
        {
            throw new ForbiddenException(
                "You cannot deactivate your own account.");
        }

        if (user.IsActive)
        {
            user.IsActive = false;

            await userRepository.UpdateAsync(user);
        }

        return user.ToAdminUserResponse(user.Role!.Name);
    }

    private async Task<User> GetUserAsync(int id)
    {
        var user = await userRepository.GetByIdAsync(id);

        if (user is null)
        {
            throw new NotFoundException("User not found.");
        }

        return user;
    }

    private async Task EnsureAdminAsync()
    {
        if (!currentUser.IsAuthenticated)
        {
            throw new UnauthorizedException(
                "Authentication is required.");
        }

        if (!currentUser.IsInRole(Roles.Admin))
        {
            throw new ForbiddenException(
                "Admin access is required.");
        }

        var admin = await userRepository
            .GetByIdAsync(currentUser.Id);

        if (admin is null ||
            !admin.IsActive ||
            admin.Role?.Name != Roles.Admin)
        {
            throw new ForbiddenException(
                "Admin access is no longer available.");
        }
    }
}