using FundRise.Core.DTOs.Profile;

namespace FundRise.Core.Service;

public interface IProfileService
{
    Task<ProfileResponse> GetProfileAsync();

    Task<ProfileResponse> UpdateProfileAsync(
        UpdateProfileRequest request);

    Task<ProfileResponse> UploadProfilePhotoAsync(
        Stream content,
        string fileName,
        long length);
}