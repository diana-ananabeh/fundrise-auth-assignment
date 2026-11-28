namespace FundRise.Core.Storage;

public interface IImageService
{
    Task<string> SaveCampaignImageAsync(
        Stream content,
        string fileName,
        long length);

    void DeleteCampaignImage(string? imageUrl);
}