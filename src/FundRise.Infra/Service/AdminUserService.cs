using FluentValidation;
using FundRise.Core.Constants;
using FundRise.Core.DTOs.Users;
using FundRise.Core.Entities;
using FundRise.Core.Exceptions;
using FundRise.Core.Mappings;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Core.Service;
using FundRise.Core.DTOs;

namespace FundRise.Infra.Service;

public class AdminUserService(
    IUserRepository userRepository,
    IRoleRepository roleRepository,
    ICurrentUser currentUser,
    IValidator<AssignRoleRequest> roleValidator,
    IAuditLogger auditLogger,
    IAuditTransaction auditTransaction)
    : IAdminUserService
{
    public async Task<PagedResult<AdminUserResponse>> GetAllAsync(
    string? search = null,
    int page = 1,
    int pageSize = 10)
    {
        await EnsureAdminAsync();

        return await userRepository.GetAllAsync(
            search, page, pageSize);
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

        var oldRole = user.Role?.Name;

        user.RoleId = role.Id;

        if (role.Name == Roles.CampaignOwner)
        {
            user.OwnerRoleGrantedAt = DateTime.UtcNow;
        }

        await auditTransaction.ExecuteAsync(async () =>
        {
            await userRepository.UpdateAsync(user);

            await auditLogger.LogAsync(
                userId: currentUser.Id,
                action: "UserRoleChanged",
                entityType: "User",
                entityId: user.Id,
                details: $"Role changed from {oldRole} to {role.Name}");
        });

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

            await auditTransaction.ExecuteAsync(async () =>
            {
                await userRepository.UpdateAsync(user);

                await auditLogger.LogAsync(
                    userId: currentUser.Id,
                    action: "UserDeactivated",
                    entityType: "User",
                    entityId: user.Id,
                    details: "User account deactivated");
            });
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
