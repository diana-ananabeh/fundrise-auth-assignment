
using FundRise.Core.Exceptions;
using FundRise.Core.Storage;

namespace FundRise.Infra.Storage;

public class LocalImageService : IImageService
{
    private readonly string _folder = Path.Combine(
        Directory.GetCurrentDirectory(),
        "wwwroot",
        "uploads",
        "campaigns");

    private static readonly string[] Allowed =
    [
        ".jpg",
        ".jpeg",
        ".png",
        ".webp"
    ];

    public async Task<string> SaveCampaignImageAsync(
        Stream content,
        string fileName,
        long length)
    {
        // Check image size (maximum 2 MB)
        if (length == 0 || length > 2 * 1024 * 1024)
            throw new InvalidFileException(
                "Image must be less than 2 MB.");

        // Check image extension
        var ext = Path.GetExtension(fileName).ToLowerInvariant();

        if (!Allowed.Contains(ext))
            throw new InvalidFileException(
                "Only jpg, jpeg, png and webp are allowed.");

        // Create folder if it does not exist
        Directory.CreateDirectory(_folder);

        // Generate a safe unique file name
        var name = $"{Guid.NewGuid()}{ext}";

        var filePath = Path.Combine(_folder, name);

        // Save image
        await using var file = File.Create(filePath);

        await content.CopyToAsync(file);

        // Return image URL
        return "/uploads/campaigns/" + name;
    }

    public void DeleteCampaignImage(string? imageUrl)
    {
        if (string.IsNullOrEmpty(imageUrl))
            return;

        var fileName = Path.GetFileName(imageUrl);

        if (string.IsNullOrEmpty(fileName))
            return;

        var filePath = Path.Combine(_folder, fileName);

        if (File.Exists(filePath))
            File.Delete(filePath);
    }
}
