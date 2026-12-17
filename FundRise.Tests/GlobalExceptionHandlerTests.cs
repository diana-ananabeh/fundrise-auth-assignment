using FundRise.API.Middleware;
using FundRise.Core.Exceptions;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging.Abstractions;

namespace FundRise.Tests;

public class GlobalExceptionHandlerTests
{
    private sealed class FakeProblemDetailsService : IProblemDetailsService
    {
        public ProblemDetailsContext? CapturedContext { get; private set; }

        public ValueTask WriteAsync(ProblemDetailsContext context)
        {
            CapturedContext = context;
            return ValueTask.CompletedTask;
        }

        public ValueTask<bool> TryWriteAsync(ProblemDetailsContext context)
        {
            CapturedContext = context;
            return ValueTask.FromResult(true);
        }
    }

    [Fact]
    public async Task ExternalError_WithCode_Returns502AndCode()
    {
        var writer = new FakeProblemDetailsService();
        var handler = new GlobalExceptionHandler(
            writer,
            NullLogger<GlobalExceptionHandler>.Instance);

        var context = new DefaultHttpContext();

        var exception = new ExternalServiceException(
            "Refund scheduling failed.",
            "CAMPAIGN_CANCELLED_REFUND_QUEUE_FAILED");

        var handled = await handler.TryHandleAsync(
            context, exception, CancellationToken.None);

        Assert.True(handled);
        Assert.Equal(502, context.Response.StatusCode);

        var problem = writer.CapturedContext!.ProblemDetails;

        Assert.Equal(502, problem.Status);
        Assert.Equal("Refund scheduling failed.", problem.Detail);
        Assert.Equal(
            "CAMPAIGN_CANCELLED_REFUND_QUEUE_FAILED",
            problem.Extensions["code"]);
    }

    [Fact]
    public async Task ExternalError_WithoutCode_Returns502WithoutCode()
    {
        var writer = new FakeProblemDetailsService();
        var handler = new GlobalExceptionHandler(
            writer,
            NullLogger<GlobalExceptionHandler>.Instance);

        var context = new DefaultHttpContext();
        var exception = new ExternalServiceException("PayPal is down.");

        var handled = await handler.TryHandleAsync(
            context, exception, CancellationToken.None);

        Assert.True(handled);
        Assert.Equal(502, context.Response.StatusCode);

        var problem = writer.CapturedContext!.ProblemDetails;

        Assert.Equal(502, problem.Status);
        Assert.Equal("PayPal is down.", problem.Detail);
        Assert.False(problem.Extensions.ContainsKey("code"));
    }
}
