using FluentValidation;
using FluentValidation.Results;
using FundRise.Core.Exceptions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Controllers;

// TEMPORARY. It lets us see every error response in Swagger before real endpoints exist.
// Delete this file in DOC-03 (final QA), or earlier once real endpoints throw these errors.
[ApiController]
[Route("api/dev/errors")]
[AllowAnonymous]
public class DevErrorsController(IWebHostEnvironment env) : ControllerBase
{
    [HttpGet("{type}")]
    public IActionResult ThrowError(string type)
    {
        if (!env.IsDevelopment()) return NotFound();

        Exception exception = type.ToLowerInvariant() switch
        {
            "validation" => new ValidationException(new[] { new ValidationFailure("Title", "'Title' must not be empty.") }),
            "badrequest" => new BadRequestException("This campaign has no reward tier yet."),
            "unauthorized" => new UnauthorizedException("Invalid email or password."),
            "forbidden" => new ForbiddenException("You can only edit your own campaigns."),
            "notfound" => new NotFoundException("Campaign 99 was not found."),
            "conflict" => new ConflictException("This reward tier is full."),
            "external" => new ExternalServiceException("PayPal did not answer."),
            _ => new InvalidOperationException("Secret internal details that must never reach the client.")
        };

        throw exception;
    }
}
