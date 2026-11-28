using FluentValidation;
using FundRise.Core.Constants;
using FundRise.Core.DTOs.Auth;
using FundRise.Core.Entities;
using FundRise.Core.Exceptions;
using FundRise.Core.Mappings;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Core.Service;

namespace FundRise.Infra.Service;

public class AuthService(
    IUserRepository userRepository,
    IRoleRepository roleRepository,
    IPasswordHasher passwordHasher,
    ITokenService tokenService,
    ICurrentUser currentUser,
    IValidator<RegisterRequest> registerValidator,
    IValidator<LoginRequest> loginValidator
) : IAuthService
{
    public async Task<RegisterResponse> RegisterAsync(
        RegisterRequest request)
    {
        await registerValidator.ValidateAndThrowAsync(request);

        var email = request.Email.Trim().ToLowerInvariant();

        if (await userRepository.EmailExistsAsync(email))
        {
            throw new ConflictException("Email already exists.");
        }

        var role = await roleRepository
            .GetByNameAsync(Roles.Backer)
            ?? throw new NotFoundException("Backer role not found.");

        var user = new User
        {
            FullName = request.FullName.Trim(),
            Email = email,
            PhoneNumber = request.PhoneNumber.Trim(),
            PasswordHash = passwordHasher.Hash(request.Password),
            RoleId = role.Id,
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };

        await userRepository.AddAsync(user);

        return user.ToRegisterResponse(role.Name);
    }
    //login auth  update 
    public async Task<LoginResponse> LoginAsync(
    LoginRequest request)
    {
        await loginValidator.ValidateAndThrowAsync(request);

        var email = request.Email.Trim().ToLowerInvariant();

        var user = await userRepository.GetByEmailAsync(email);

        if (user == null)
        {
            throw new UnauthorizedException(
                "Invalid email or password.");
        }

        if (!user.IsActive)
        {
            throw new UnauthorizedException(
                "Invalid email or password.");
        }

        if (!passwordHasher.Verify(
            request.Password, user.PasswordHash))
        {
            throw new UnauthorizedException(
                "Invalid email or password.");
        }

        var role = user.Role?.Name
            ?? throw new UnauthorizedException(
                "Invalid email or password.");

        var (token, expiresAt) = tokenService.CreateToken(
            user.Id,
            user.Email,
            role);

        return new LoginResponse(
            user.Id,
            user.FullName,
            user.Email,
            role,
            token,
            expiresAt
        );
    }
    public async Task<OwnerUpgradeResponse> RequestOwnerRoleAsync()
    {
        var user = await userRepository
            .GetByIdAsync(currentUser.Id)
            ?? throw new NotFoundException("User not found.");

        if (!user.IsActive)
        {
            throw new ForbiddenException("Account is inactive.");
        }

        if (user.Role?.Name != Roles.Backer)
        {
            throw new ForbiddenException(
                "Only Backers can request the Campaign Owner role.");
        }

        var ownerRole = await roleRepository
            .GetByNameAsync(Roles.CampaignOwner)
            ?? throw new NotFoundException(
                "Campaign Owner role not found.");

        var grantedAt = DateTime.UtcNow;

        user.RoleId = ownerRole.Id;
        user.OwnerRoleGrantedAt = grantedAt;

        await userRepository.UpdateAsync(user);

        var (token, expiresAt) = tokenService.CreateToken(
            user.Id,
            user.Email,
            ownerRole.Name);

        return new OwnerUpgradeResponse(
            user.Id,
            ownerRole.Name,
            grantedAt,
            token,
            expiresAt
        );
    }
}