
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

    private readonly string _profileFolder = Path.Combine(
    Directory.GetCurrentDirectory(),
    "wwwroot",
    "uploads",
    "profiles");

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
        var (ext, bytes) = await ReadAndValidateImageAsync(content, fileName, length);

        Directory.CreateDirectory(_folder);

        var name = $"{Guid.NewGuid()}{ext}";
        var filePath = Path.Combine(_folder, name);

        await File.WriteAllBytesAsync(filePath, bytes);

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
    public async Task<string> SaveProfileImageAsync(
        Stream content,
        string fileName,
        long length)
    {
        var (ext, bytes) = await ReadAndValidateImageAsync(content, fileName, length);

        Directory.CreateDirectory(_profileFolder);

        var name = $"{Guid.NewGuid()}{ext}";
        var filePath = Path.Combine(_profileFolder, name);

        await File.WriteAllBytesAsync(filePath, bytes);

        return "/uploads/profiles/" + name;
    }

    private static bool IsValidImageSignature(
        byte[] bytes,
        string extension)
    {
        return extension switch
        {
            ".jpg" or ".jpeg" =>
                bytes.Length >= 3 &&
                bytes[0] == 0xFF &&
                bytes[1] == 0xD8 &&
                bytes[2] == 0xFF,

            ".png" =>
                bytes.Length >= 8 &&
                bytes[0] == 0x89 &&
                bytes[1] == 0x50 &&
                bytes[2] == 0x4E &&
                bytes[3] == 0x47 &&
                bytes[4] == 0x0D &&
                bytes[5] == 0x0A &&
                bytes[6] == 0x1A &&
                bytes[7] == 0x0A,

            ".webp" =>
                bytes.Length >= 12 &&
                bytes[0] == 0x52 &&
                bytes[1] == 0x49 &&
                bytes[2] == 0x46 &&
                bytes[3] == 0x46 &&
                bytes[8] == 0x57 &&
                bytes[9] == 0x45 &&
                bytes[10] == 0x42 &&
                bytes[11] == 0x50,

            _ => false
        };
    }

    public void DeleteProfileImage(string? imageUrl)
    {
        if (string.IsNullOrWhiteSpace(imageUrl))
            return;

        if (!imageUrl.StartsWith(
            "/uploads/profiles/",
            StringComparison.Ordinal))
            return;

        var fileName = Path.GetFileName(imageUrl);

        if (string.IsNullOrEmpty(fileName))
            return;

        var ext = Path.GetExtension(fileName)
            .ToLowerInvariant();

        if (!Allowed.Contains(ext))
            return;

        if (!Guid.TryParse(
            Path.GetFileNameWithoutExtension(fileName),
            out _))
            return;

        var filePath = Path.Combine(
            _profileFolder, fileName);

        if (File.Exists(filePath))
            File.Delete(filePath);
    }

    private static async Task<(string Extension, byte[] Bytes)> ReadAndValidateImageAsync(
        Stream content,
        string fileName,
        long length)
    {
        const int maxSize = 2 * 1024 * 1024;

        if (length <= 0 || length > maxSize)
        {
            throw new InvalidFileException(
                "Image must be between 1 byte and 2 MB.");
        }

        var ext = Path.GetExtension(fileName).ToLowerInvariant();

        if (!Allowed.Contains(ext))
        {
            throw new InvalidFileException(
                "Only jpg, jpeg, png and webp are allowed.");
        }

        using var buffer = new MemoryStream();
        var chunk = new byte[8192];
        int bytesRead;

        while ((bytesRead = await content.ReadAsync(chunk.AsMemory())) > 0)
        {
            if (buffer.Length + bytesRead > maxSize)
            {
                throw new InvalidFileException(
                    "Image must not exceed 2 MB.");
            }

            await buffer.WriteAsync(chunk.AsMemory(0, bytesRead));
        }

        var bytes = buffer.ToArray();

        if (!IsValidImageSignature(bytes, ext))
        {
            throw new InvalidFileException(
                "Invalid image content.");
        }

        return (ext, bytes);
    }

}