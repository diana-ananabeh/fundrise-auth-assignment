
using FluentValidation;
using FundRise.Core.Constants;
using FundRise.Core.DTOs.Users;
using FundRise.Core.Entities;
using FundRise.Core.Exceptions;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Core.Validators;
using FundRise.Infra.Service;
using Xunit;

namespace FundRise.Tests;

public class AdminUserServiceTests
{
    private readonly FakeUserRepository _users;
    private readonly FakeRoleRepository _roles;
    private readonly FakeCurrentUser _currentUser;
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
            new AssignRoleRequestValidator());
    }

    [Fact]
    public async Task GetAll_ActiveAdmin_ReturnsUsers()
    {
        var result = await _service.GetAllAsync();

        Assert.Equal(2, result.Count);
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

        public Task<List<User>> GetAllAsync(string? search = null)
        {
            var query = Users.AsEnumerable();

            if (!string.IsNullOrWhiteSpace(search))
            {
                query = query.Where(u =>
                    u.FullName.Contains(
                        search, StringComparison.OrdinalIgnoreCase) ||
                    u.Email.Contains(
                        search, StringComparison.OrdinalIgnoreCase));
            }

            return Task.FromResult(query.ToList());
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
