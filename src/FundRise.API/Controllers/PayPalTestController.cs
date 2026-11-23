
using Microsoft.AspNetCore.Mvc;
using FundRise.Core.Service;

namespace FundRise.API.Controllers;

[ApiController]
[Route("api/paypal-test")]
public class PayPalTestController : ControllerBase
{
    private readonly IPayPalService _payPalService;
    private readonly IWebHostEnvironment _environment;

    public PayPalTestController(
       IPayPalService payPalService,
        IWebHostEnvironment environment)
    {
        _payPalService = payPalService;
        _environment = environment;
    }

    [HttpGet("connection")]
    public async Task<IActionResult> TestConnection()
    {
        if (!_environment.IsDevelopment())
        {
            return NotFound();
        }

        try
        {
            string token = await _payPalService.GetAccessTokenAsync();

            if (string.IsNullOrWhiteSpace(token))
            {
                return StatusCode(502, new
                {
                    message = "PayPal did not return a valid access token."
                });
            }

            return Ok(new
            {
                message = "PayPal Sandbox connection successful!"
            });
        }
        catch (HttpRequestException)
        {
            return StatusCode(502, new
            {
                message = "PayPal Sandbox connection failed."
            });
        }
        catch (Exception)
        {
            return StatusCode(500, new
            {
                message = "PayPal connection test failed."
            });
        }
    }

[HttpPost("create-order")]
public async Task<IActionResult> CreateOrder()
{
    if (!_environment.IsDevelopment())
    {
        return NotFound();
    }

    try
    {
string approveUrl = await _payPalService.CreateOrderAsync();

return Ok(new
{
    message = "PayPal Sandbox order created successfully!",
    approveUrl = approveUrl
});

    }
    catch (HttpRequestException)
    {
        return StatusCode(502, new
        {
            message = "Failed to create PayPal order."
        });
    }
    catch (Exception)
    {
        return StatusCode(500, new
        {
            message = "An error occurred while creating the order."
        });
    }
}

[HttpGet("order-status/{orderId}")]
public async Task<IActionResult> GetOrderStatus(string orderId)
{
    if (!_environment.IsDevelopment())
        return NotFound();

    try
    {
        string status = await _payPalService.GetOrderAsync(orderId);

        return Ok(new
        {
            orderId = orderId,
            status = status
        });
    }
    catch (HttpRequestException)
    {
        return StatusCode(502, new
        {
            message = "Failed to get PayPal order status."
        });
    }
    catch (Exception)
    {
        return StatusCode(500, new
        {
            message = "An error occurred while checking the order."
        });
    }
}

[HttpPost("capture/{orderId}")]
public async Task<IActionResult> CaptureOrder(string orderId)
{
    if (!_environment.IsDevelopment())
        return NotFound();

    try
    {
        string status = await _payPalService.CaptureOrderAsync(orderId);

        return Ok(new
        {
            message = "PayPal capture request completed.",
            status = status
        });
    }
    catch (HttpRequestException)
    {
        return StatusCode(502, new
        {
            message = "Failed to capture PayPal order."
        });
    }
    catch (Exception)
    {
        return StatusCode(500, new
        {
            message = "An error occurred during capture."
        });
    }
}

[HttpPost("refund/{orderId}")]
public async Task<IActionResult> RefundOrder(string orderId)
{
    if (!_environment.IsDevelopment())
        return NotFound();

    try
    {
        string captureId = await _payPalService.GetCaptureIdAsync(orderId);

        string status = await _payPalService.RefundCaptureAsync(captureId);

        return Ok(new
        {
            message = "PayPal refund request completed.",
            status = status
        });
    }
    catch (HttpRequestException)
    {
        return StatusCode(502, new
        {
            message = "Failed to refund PayPal payment."
        });
    }
    catch (Exception)
    {
        return StatusCode(500, new
        {
            message = "An error occurred during refund."
        });
    }
}


}
