using FluentValidation;
using FundRise.Core.Constants;
using FundRise.Core.DTOs.Auth;
using FundRise.Core.DTOs.Email;
using FundRise.Core.Entities;
using FundRise.Core.Exceptions;
using FundRise.Core.Mappings;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Core.Service;
using FundRise.Infra.Data;
using Microsoft.EntityFrameworkCore;
using System.Security.Cryptography;
using System.Text;

namespace FundRise.Infra.Service;

public class AuthService(
    IUserRepository userRepository,
    IRoleRepository roleRepository,
    IPasswordHasher passwordHasher,
    ITokenService tokenService,
    ICurrentUser currentUser,
    AppDbContext db,
    IEmailSender emailSender,
    IValidator<RegisterRequest> registerValidator,
    IValidator<LoginRequest> loginValidator,
    IValidator<ForgotPasswordRequest> forgotPasswordValidator,
    IValidator<ResetPasswordRequest> resetPasswordValidator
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

        var requestedRole = string.IsNullOrWhiteSpace(request.Role)
            ? Roles.Backer
            : request.Role.Trim();

        var role = await roleRepository
            .GetByNameAsync(requestedRole)
            ?? throw new NotFoundException($"{requestedRole} role not found.");

        var user = new User
        {
            FullName = request.FullName.Trim(),
            Email = email,
            PhoneNumber = request.PhoneNumber.Trim(),
            PasswordHash = passwordHasher.Hash(request.Password),
            RoleId = role.Id,
            OwnerRoleGrantedAt = requestedRole == Roles.CampaignOwner ? DateTime.UtcNow : null,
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

    public async Task<MessageResponse> ForgotPasswordAsync(
        ForgotPasswordRequest request,
        CancellationToken cancellationToken = default)
    {
        await forgotPasswordValidator.ValidateAndThrowAsync(request, cancellationToken);

        const string genericMessage =
            "If an account with that email exists, a password reset link has been sent.";

        var email = request.Email.Trim().ToLowerInvariant();
        var user = await db.Users.FirstOrDefaultAsync(
            u => u.Email.ToLower() == email, cancellationToken);

        if (user is null)
            return new MessageResponse(genericMessage);

        var rawToken = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
        var tokenHash = Convert.ToHexString(
            SHA256.HashData(Encoding.UTF8.GetBytes(rawToken)));

        db.PasswordResetTokens.Add(new PasswordResetToken
        {
            UserId = user.Id,
            TokenHash = tokenHash,
            ExpiresAt = DateTime.UtcNow.AddMinutes(15),
            IsUsed = false,
            CreatedAt = DateTime.UtcNow
        });
        await db.SaveChangesAsync(cancellationToken);

        var resetLink = $"http://localhost:4200/reset-password?token={Uri.EscapeDataString(rawToken)}";

        await emailSender.SendAsync(
            user.Email,
            "Reset your FundRise password",
            $"""
                <p>Hello {user.FullName},</p>
                <p>Click the link below to reset your password (valid for 15 minutes and can be used once):</p>
                <p><a href="{resetLink}">Reset Password</a></p>
                <p>If you did not request this, you can ignore this email.</p>
                """,
            cancellationToken);

        return new MessageResponse(genericMessage);
    }

    public async Task<MessageResponse> ResetPasswordAsync(
        ResetPasswordRequest request,
        CancellationToken cancellationToken = default)
    {
        await resetPasswordValidator.ValidateAndThrowAsync(request, cancellationToken);

        var tokenHash = Convert.ToHexString(
            SHA256.HashData(Encoding.UTF8.GetBytes(request.Token)));

        var resetToken = await db.PasswordResetTokens
            .Include(t => t.User)
            .FirstOrDefaultAsync(t => t.TokenHash == tokenHash, cancellationToken);

        if (resetToken is null || resetToken.IsUsed || resetToken.ExpiresAt < DateTime.UtcNow || resetToken.User is null)
            throw new BadRequestException("This reset link is invalid or has expired.");

        resetToken.User.PasswordHash = passwordHasher.Hash(request.NewPassword);
        resetToken.IsUsed = true;

        await db.SaveChangesAsync(cancellationToken);

        return new MessageResponse("Your password has been reset successfully. Please log in.");
    }
}