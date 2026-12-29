using FundRise.Core.DTOs.Profile;
using FundRise.Core.Exceptions;
using FundRise.Core.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class ProfileController(
    IProfileService profileService) : ControllerBase
{
    // Retrieve the current user's profile
    [HttpGet]
    [ProducesResponseType(typeof(ProfileResponse), 200)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    [ProducesResponseType(404)]
    public async Task<ActionResult<ProfileResponse>> GetProfile()
    {
        var response = await profileService.GetProfileAsync();

        return Ok(response);
    }

    // Update the current user's profile
    [HttpPut]
    [ProducesResponseType(typeof(ProfileResponse), 200)]
    [ProducesResponseType(400)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    [ProducesResponseType(404)]
    public async Task<ActionResult<ProfileResponse>> UpdateProfile(
        UpdateProfileRequest request)
    {
        var response = await profileService
            .UpdateProfileAsync(request);

        return Ok(response);
    }

    // Upload or replace profile photo
    [HttpPost("photo")]
    [Consumes("multipart/form-data")]
    [ProducesResponseType(typeof(ProfileResponse), 200)]
    [ProducesResponseType(400)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    [ProducesResponseType(404)]
    public async Task<ActionResult<ProfileResponse>> UploadPhoto(
        IFormFile file)
    {
        if (file is null || file.Length == 0)
        {
            throw new InvalidFileException(
                "Please select an image.");
        }

        await using var stream = file.OpenReadStream();

        var response = await profileService
            .UploadProfilePhotoAsync(
                stream,
                file.FileName,
                file.Length);

        return Ok(response);
    }
}