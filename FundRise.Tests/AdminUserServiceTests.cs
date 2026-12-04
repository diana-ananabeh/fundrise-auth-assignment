
using FluentValidation;
using FundRise.Core.Constants;
using FundRise.Core.DTOs.Users;
using FundRise.Core.Entities;
using FundRise.Core.Exceptions;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Core.Service;
using FundRise.Core.Validators;
using FundRise.Infra.Service;
using Xunit;
using FundRise.Core.DTOs;
using FundRise.Core.Mappings;

namespace FundRise.Tests;

public class AdminUserServiceTests
{
    private readonly FakeUserRepository _users;
    private readonly FakeRoleRepository _roles;
    private readonly FakeCurrentUser _currentUser;
    private readonly FakeAuditLogger _auditLogger = new();
    private readonly AdminUserService _service;

    public AdminUserServiceTests()
    {
        _roles = new FakeRoleRepository();

        _users = new FakeUserRepository();

        _users.Users.AddRange(
        [
            new User
            {
                Id = 1,
                FullName = "Test Admin",
                Email = "admin@example.com",
                RoleId = 1,
                Role = _roles.RolesList[0],
                IsActive = true
            },
            new User
            {
                Id = 2,
                FullName = "Test Backer",
                Email = "backer@example.com",
                RoleId = 3,
                Role = _roles.RolesList[2],
                IsActive = true
            }
        ]);

        _currentUser = new FakeCurrentUser();

        _service = new AdminUserService(
            _users,
            _roles,
            _currentUser,
            new AssignRoleRequestValidator(),
            _auditLogger,
            new FakeAuditTransaction());
    }

    [Fact]
    public async Task GetAll_ActiveAdmin_ReturnsUsers()
    {
        var result = await _service.GetAllAsync();

        Assert.Equal(2, result.Items.Count);
        Assert.Equal(2, result.TotalCount);
        Assert.Equal(1, result.Page);
        Assert.Equal(10, result.PageSize);
        Assert.Equal(1, result.TotalPages);
    }
    // Search by email
    [Theory]
    [InlineData("TEST BACKER", 2)]
    [InlineData("test backer", 2)]
    [InlineData("BACKER@EXAMPLE.COM", 2)]
    [InlineData("ADMIN@EXAMPLE.COM", 1)]
    public async Task GetAll_Search_ReturnsMatchingUsers(
    string search, int expectedId)
    {
        var result = await _service.GetAllAsync(
            search, 1, 10);

        var user = Assert.Single(result.Items);

        Assert.Equal(expectedId, user.Id);
        Assert.Equal(1, result.TotalCount);
    }
    //Verify pagination
    [Fact]
    public async Task GetAll_PageTwo_ReturnsCorrectSlice()
    {
        var result = await _service.GetAllAsync(
            null, 2, 1);

        var user = Assert.Single(result.Items);

        Assert.Equal(2, user.Id);
        Assert.Equal(2, result.TotalCount);
        Assert.Equal(2, result.Page);
        Assert.Equal(1, result.PageSize);
        Assert.Equal(2, result.TotalPages);
    }
    [Fact]
    public async Task AssignRole_AnotherAdmin_CanDemote()
    {
        var target = _users.Users[1];

        target.RoleId = 1;
        target.Role = _roles.RolesList[0];

        var result = await _service.AssignRoleAsync(
            2, new AssignRoleRequest(Roles.Backer));

        Assert.Equal(Roles.Backer, result.Role);
        Assert.Equal(3, target.RoleId);
        Assert.True(target.IsActive);
        Assert.Equal(1, _users.UpdateCount);
    }
    //Demote another Admin
    [Fact]
    public async Task GetAll_NoMatch_ReturnsEmptyPage()
    {
        var result = await _service.GetAllAsync(
            "NonExistentUser999", 1, 10);

        Assert.Empty(result.Items);
        Assert.Equal(0, result.TotalCount);
        Assert.Equal(0, result.TotalPages);
        Assert.Equal(1, result.Page);
        Assert.Equal(10, result.PageSize);
    }
    //Literal wildcard search
    [Theory]
    [InlineData("_")]
    [InlineData("%")]
    [InlineData("\\")]
    public async Task GetAll_WildcardSearch_ReturnsEmptyPage(
    string search)
    {
        var result = await _service.GetAllAsync(
            search, 1, 10);

        Assert.Empty(result.Items);
        Assert.Equal(0, result.TotalCount);
    }
    [Fact]
    public async Task GetAll_UnauthenticatedUser_ThrowsUnauthorized()
    {
        _currentUser.IsAuthenticated = false;

        await Assert.ThrowsAsync<UnauthorizedException>(
            () => _service.GetAllAsync());
    }

    [Theory]
    [InlineData(Roles.Backer)]
    [InlineData(Roles.CampaignOwner)]
    public async Task GetAll_NonAdmin_ThrowsForbidden(string role)
    {
        _currentUser.Role = role;

        await Assert.ThrowsAsync<ForbiddenException>(
            () => _service.GetAllAsync());
    }

    [Fact]
    public async Task GetAll_InactiveAdmin_ThrowsForbidden()
    {
        _users.Users[0].IsActive = false;

        await Assert.ThrowsAsync<ForbiddenException>(
            () => _service.GetAllAsync());
    }

    [Fact]
    public async Task GetAll_DemotedAdmin_ThrowsForbidden()
    {
        // JWT still contains Admin, but database role changed.
        _users.Users[0].RoleId = 3;
        _users.Users[0].Role = _roles.RolesList[2];

        await Assert.ThrowsAsync<ForbiddenException>(
            () => _service.GetAllAsync());
    }

    [Theory]
    [InlineData(Roles.Admin, 1)]
    [InlineData(Roles.CampaignOwner, 2)]
    [InlineData(Roles.Backer, 3)]
    public async Task AssignRole_ValidRole_UpdatesUser(
        string role, int roleId)
    {
        var result = await _service.AssignRoleAsync(
            2, new AssignRoleRequest(role));

        Assert.Equal(role, result.Role);
        Assert.Equal(roleId, _users.Users[1].RoleId);
    }

    [Fact]
    public async Task AssignRole_CampaignOwner_RecordsGrantDate()
    {
        var before = DateTime.UtcNow;

        await _service.AssignRoleAsync(
            2, new AssignRoleRequest(Roles.CampaignOwner));

        var grantedAt = _users.Users[1].OwnerRoleGrantedAt;

        Assert.NotNull(grantedAt);
        Assert.InRange(grantedAt.Value, before, DateTime.UtcNow);
        Assert.Equal(1, _users.UpdateCount);
    }

    [Fact]
    public async Task AssignRole_InvalidRole_ThrowsValidationException()
    {
        await Assert.ThrowsAsync<ValidationException>(
            () => _service.AssignRoleAsync(
                2, new AssignRoleRequest("Manager")));

        Assert.Equal(3, _users.Users[1].RoleId);
        Assert.Equal(0, _users.UpdateCount);
    }

    [Fact]
    public async Task AssignRole_NonexistentUser_ThrowsNotFound()
    {
        await Assert.ThrowsAsync<NotFoundException>(
            () => _service.AssignRoleAsync(
                999, new AssignRoleRequest(Roles.Backer)));
    }

    [Fact]
    public async Task AssignRole_SelfDemotion_ThrowsForbidden()
    {
        await Assert.ThrowsAsync<ForbiddenException>(
            () => _service.AssignRoleAsync(
                1, new AssignRoleRequest(Roles.Backer)));

        Assert.Equal(1, _users.Users[0].RoleId);
        Assert.Equal(0, _users.UpdateCount);
    }

    [Fact]
    public async Task AssignRole_SameRole_DoesNotUpdateUser()
    {
        var result = await _service.AssignRoleAsync(
            2, new AssignRoleRequest(Roles.Backer));

        Assert.Equal(Roles.Backer, result.Role);
        Assert.Equal(0, _users.UpdateCount);
    }

    [Fact]
    public async Task Deactivate_ActiveUser_SetsIsActiveFalse()
    {
        var result = await _service.DeactivateAsync(2);

        Assert.False(result.IsActive);
        Assert.False(_users.Users[1].IsActive);
        Assert.Equal(1, _users.UpdateCount);
    }

    [Fact]
    public async Task Deactivate_InactiveUser_DoesNotUpdateAgain()
    {
        _users.Users[1].IsActive = false;

        var result = await _service.DeactivateAsync(2);

        Assert.False(result.IsActive);
        Assert.Equal(0, _users.UpdateCount);
    }

    [Fact]
    public async Task Deactivate_NonexistentUser_ThrowsNotFound()
    {
        await Assert.ThrowsAsync<NotFoundException>(
            () => _service.DeactivateAsync(999));
    }

    [Fact]
    public async Task Deactivate_OwnAccount_ThrowsForbidden()
    {
        await Assert.ThrowsAsync<ForbiddenException>(
            () => _service.DeactivateAsync(1));

        Assert.True(_users.Users[0].IsActive);
        Assert.Equal(0, _users.UpdateCount);
    }

    // In-memory dependencies used only for unit testing.

    private class FakeUserRepository : IUserRepository
    {
        public List<User> Users { get; } = [];

        public int UpdateCount { get; private set; }

        public Task<bool> EmailExistsAsync(string email)
        {
            return Task.FromResult(
                Users.Any(u => u.Email == email));
        }

        public Task<User?> GetByEmailAsync(string email)
        {
            return Task.FromResult(
                Users.FirstOrDefault(u => u.Email == email));
        }

        public Task<User?> GetByIdAsync(int id)
        {
            return Task.FromResult(
                Users.FirstOrDefault(u => u.Id == id));
        }

        public Task<PagedResult<AdminUserResponse>> GetAllAsync(
    string? search,
    int page,
    int pageSize)
        {
            var query = Users.AsEnumerable();

            if (!string.IsNullOrWhiteSpace(search))
            {
                var keyword = search.Trim();

                query = query.Where(u =>
                    u.FullName.Contains(
                        keyword, StringComparison.OrdinalIgnoreCase) ||
                    u.Email.Contains(
                        keyword, StringComparison.OrdinalIgnoreCase));
            }

            var total = query.Count();

            var offset = (long)(page - 1) * pageSize;

            List<AdminUserResponse> items = [];

            if (offset < total)
            {
                items = query
                    .OrderBy(u => u.Id)
                    .Skip((int)offset)
                    .Take(pageSize)
                    .Select(u => u.ToAdminUserResponse(u.Role!.Name))
                    .ToList();
            }

            return Task.FromResult(
                new PagedResult<AdminUserResponse>(
                    items, total, page, pageSize));
        }

        public Task AddAsync(User user)
        {
            Users.Add(user);
            return Task.CompletedTask;
        }

        public Task UpdateAsync(User user)
        {
            UpdateCount++;
            return Task.CompletedTask;
        }
    }

    private class FakeRoleRepository : IRoleRepository
    {
        public List<Role> RolesList { get; } =
        [
            new Role { Id = 1, Name = Roles.Admin },
            new Role { Id = 2, Name = Roles.CampaignOwner },
            new Role { Id = 3, Name = Roles.Backer }
        ];

        public Task<Role?> GetByNameAsync(string name)
        {
            return Task.FromResult(
                RolesList.FirstOrDefault(r => r.Name == name));
        }
    }

    [Fact]
    public async Task AssignRole_ChangedRole_CreatesAuditLog()
    {
        await _service.AssignRoleAsync(
            2, new AssignRoleRequest(Roles.CampaignOwner));

        var log = Assert.Single(_auditLogger.Logs);

        Assert.Equal(1, log.UserId);
        Assert.Equal("UserRoleChanged", log.Action);
        Assert.Equal("User", log.EntityType);
        Assert.Equal(2, log.EntityId);
        Assert.Equal(
            "Role changed from Backer to CampaignOwner",
            log.Details);
    }

    [Fact]
    public async Task Deactivate_ActiveUser_CreatesAuditLog()
    {
        await _service.DeactivateAsync(2);

        var log = Assert.Single(_auditLogger.Logs);

        Assert.Equal(1, log.UserId);
        Assert.Equal("UserDeactivated", log.Action);
        Assert.Equal("User", log.EntityType);
        Assert.Equal(2, log.EntityId);
        Assert.Equal("User account deactivated", log.Details);
    }

    [Fact]
    public async Task AssignRole_SameRole_DoesNotCreateAuditLog()
    {
        await _service.AssignRoleAsync(
            2, new AssignRoleRequest(Roles.Backer));

        Assert.Empty(_auditLogger.Logs);
    }

    [Fact]
    public async Task Deactivate_InactiveUser_DoesNotCreateAuditLog()
    {
        _users.Users[1].IsActive = false;

        await _service.DeactivateAsync(2);

        Assert.Empty(_auditLogger.Logs);
    }

    [Fact]
    public async Task AssignRole_ForbiddenOperation_DoesNotCreateAuditLog()
    {
        await Assert.ThrowsAsync<ForbiddenException>(
            () => _service.AssignRoleAsync(
                1, new AssignRoleRequest(Roles.Backer)));

        Assert.Empty(_auditLogger.Logs);
    }

    [Fact]
    public async Task Deactivate_ForbiddenOperation_DoesNotCreateAuditLog()
    {
        await Assert.ThrowsAsync<ForbiddenException>(
            () => _service.DeactivateAsync(1));

        Assert.Empty(_auditLogger.Logs);
    }

    [Fact]
    public async Task GetAll_DoesNotCreateAuditLog()
    {
        await _service.GetAllAsync();

        Assert.Empty(_auditLogger.Logs);
    }

    private class FakeAuditLogger : IAuditLogger
    {
        public List<AuditLog> Logs { get; } = [];

        public Task LogAsync(
            int? userId,
            string action,
            string entityType,
            int? entityId = null,
            string? details = null,
            CancellationToken cancellationToken = default)
        {
            Logs.Add(new AuditLog
            {
                UserId = userId,
                Action = action,
                EntityType = entityType,
                EntityId = entityId,
                Details = details
            });

            return Task.CompletedTask;
        }
    }

    private class FakeCurrentUser : ICurrentUser
    {
        public int Id { get; set; } = 1;

        public string Email { get; set; } = "admin@example.com";

        public string Role { get; set; } = Roles.Admin;

        public bool IsAuthenticated { get; set; } = true;

        public bool IsInRole(string role)
        {
            return Role == role;
        }
    }
}
