namespace FundRise.Core.Exceptions;

// Base class for every error WE throw on purpose.
// The message of these exceptions is written for the client, so it is safe to show it.
public abstract class AppException(string message) : Exception(message);

// 400: the request is wrong (for example an invalid status change)
public class BadRequestException(string message) : AppException(message);

// 401: nobody is logged in, or the login failed
public class UnauthorizedException(string message) : AppException(message);

// 403: logged in, but not allowed (for example editing someone else's campaign)
public class ForbiddenException(string message) : AppException(message);

// 404: the thing does not exist
public class NotFoundException(string message) : AppException(message);

// 409: the request clashes with the current state (duplicate email, full reward tier)
public class ConflictException(string message) : AppException(message);

// 400: a bad upload (Lecture 9)
public class InvalidFileException(string message) : AppException(message);

// 502: an outside service failed (PayPal, SMTP)
public class ExternalServiceException(
    string message,
    string? code = null) : AppException(message)
{
    public string? Code { get; } = code;
}
public sealed class AiRateLimitException(string message) : Exception(message);

public sealed class AiServiceUnavailableException(string message) : Exception(message);
