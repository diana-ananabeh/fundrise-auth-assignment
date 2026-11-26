using System.Threading.Tasks;
using FundRise.Core.DTOs.Payments;

namespace FundRise.Core.Service;

public interface IPayPalService
{
    Task<string> GetAccessTokenAsync();

    Task<string> CreateOrderAsync();

    Task<PayPalOrderResponse> CreateOrderAsync(decimal amount);

    Task<string> GetOrderAsync(string orderId);

    Task<string> CaptureOrderAsync(string orderId);

    Task<PayPalCaptureResponse> CapturePaymentAsync(string orderId);

    Task<string> GetCaptureIdAsync(string orderId);

    Task<string> RefundCaptureAsync(string captureId);
    Task<PayPalCaptureResponse> GetCaptureDetailsAsync(string orderId);
}