namespace FundRise.Core.Storage;

public interface IImageService
{
    Task<string> SaveCampaignImageAsync(
        Stream content,
        string fileName,
        long length);

    void DeleteCampaignImage(string? imageUrl);

    // FR-05: Profile photo storage
    Task<string> SaveProfileImageAsync(
        Stream content,
        string fileName,
        long length);

    void DeleteProfileImage(string? imageUrl);
}