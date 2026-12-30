using FluentValidation;
using FundRise.Core.Exceptions;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Middleware;

// One class catches every exception from every endpoint and turns it into
// a clean ProblemDetails response (Lecture 6). Controllers need no try/catch.
public class GlobalExceptionHandler(
    IProblemDetailsService problemDetails,
    ILogger<GlobalExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext context, Exception exception, CancellationToken ct)
    {
        var (status, title) = exception switch
        {
            ValidationException => (400, "Validation failed"),
            BadRequestException => (400, "Bad request"),
            InvalidFileException => (400, "Invalid file"),
            UnauthorizedException => (401, "Unauthorized"),
            ForbiddenException => (403, "Forbidden"),
            NotFoundException => (404, "Resource not found"),
            ConflictException => (409, "Conflict"),
            ExternalServiceException => (502, "External service error"),
            AiRateLimitException => (StatusCodes.Status429TooManyRequests, "AI Rate Limit Exceeded"),
            AiServiceUnavailableException => (StatusCodes.Status503ServiceUnavailable, "AI Assistant Unavailable"),
            _ => (500, "An unexpected error occurred")
        };

        if (status == 500) logger.LogError(exception, "Unhandled exception");
        else if (status == 502) logger.LogWarning(exception, "An external service failed");

        context.Response.StatusCode = status;

        var problem = new ProblemDetails 
        {
            Status = status,
            Title = title,
            // Our own exceptions carry a message written for the client.
            // Unexpected errors (500) never leak details.
            Detail = exception is AppException || 
            exception is AiRateLimitException || 
            exception is AiServiceUnavailableException ?
            exception.Message : null
        };

        if (exception is ExternalServiceException externalException &&
            !string.IsNullOrWhiteSpace(externalException.Code))
        {
            problem.Extensions["code"] = externalException.Code;
        }

        // Validation errors come as a list of field -> messages
        if (exception is ValidationException ve)
        {
            problem.Extensions["errors"] = ve.Errors
                .GroupBy(e => e.PropertyName)
                .ToDictionary(g => g.Key, g => g.Select(e => e.ErrorMessage).ToArray());
        }

        return await problemDetails.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = context,
            ProblemDetails = problem
        });
    }
}
