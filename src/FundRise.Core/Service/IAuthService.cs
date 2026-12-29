using FundRise.Core.DTOs.Auth;

namespace FundRise.Core.Service;

public interface IAuthService
{
    Task<RegisterResponse> RegisterAsync(
        RegisterRequest request);

    Task<OwnerUpgradeResponse> RequestOwnerRoleAsync();

    Task<LoginResponse> LoginAsync(
        LoginRequest request);

    Task<MessageResponse> ForgotPasswordAsync(
        ForgotPasswordRequest request,
        CancellationToken cancellationToken = default);

    Task<MessageResponse> ResetPasswordAsync(
        ResetPasswordRequest request,
        CancellationToken cancellationToken = default);
}