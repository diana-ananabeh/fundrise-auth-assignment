using FluentValidation;
using FundRise.Core.DTOs.Profile;
using FundRise.Core.Entities;
using FundRise.Core.Exceptions;
using FundRise.Core.Mappings;
using FundRise.Core.Repository;
using FundRise.Core.Security;
using FundRise.Core.Service;
using FundRise.Core.Storage;

namespace FundRise.Infra.Service;

public class ProfileService(
    IUserRepository userRepository,
    ICurrentUser currentUser,
    IValidator<UpdateProfileRequest> updateValidator,
    IImageService imageService
) : IProfileService
{
    public async Task<ProfileResponse> GetProfileAsync()
    {
        var user = await GetCurrentUserAsync();

        return user.ToProfileResponse(user.Role!.Name);
    }

    public async Task<ProfileResponse> UpdateProfileAsync(
        UpdateProfileRequest request)
    {
        var user = await GetCurrentUserAsync();

        await updateValidator.ValidateAndThrowAsync(request);

        user.FullName = request.FullName.Trim();
        user.PhoneNumber = request.PhoneNumber.Trim();

        await userRepository.UpdateAsync(user);

        return user.ToProfileResponse(user.Role!.Name);
    }
    public async Task<ProfileResponse> UploadProfilePhotoAsync(
    Stream content,
    string fileName,
    long length)
    {
        var user = await GetCurrentUserAsync();

        var oldPhotoUrl = user.PhotoUrl;

        var newPhotoUrl = await imageService
            .SaveProfileImageAsync(
                content,
                fileName,
                length);

        user.PhotoUrl = newPhotoUrl;

        try
        {
            await userRepository.UpdateAsync(user);
        }
        catch
        {
            user.PhotoUrl = oldPhotoUrl;

            // Attempt to remove the unused new photo
            TryDeletePhoto(newPhotoUrl);

            throw;
        }

        // Remove the old photo after successful database update
        TryDeletePhoto(oldPhotoUrl);

        return user.ToProfileResponse(user.Role!.Name);
    }
    private void TryDeletePhoto(string? photoUrl)
    {
        try
        {
            imageService.DeleteProfileImage(photoUrl);
        }
        catch (IOException)
        {
            // File cleanup failed.
        }
        catch (UnauthorizedAccessException)
        {
            // File cleanup permission denied.
        }
    }
    private async Task<User> GetCurrentUserAsync()
    {
        var user = await userRepository
            .GetByIdAsync(currentUser.Id)
            ?? throw new NotFoundException("User not found.");

        if (!user.IsActive)
        {
            throw new ForbiddenException(
                "Account is inactive.");
        }

        if (user.Role is null)
        {
            throw new ForbiddenException(
                "Account role is unavailable.");
        }

        return user;
    }
}