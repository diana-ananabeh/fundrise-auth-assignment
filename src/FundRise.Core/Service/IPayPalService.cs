
using System.Threading.Tasks;

namespace FundRise.Core.Service;

public interface IPayPalService
{
    Task<string> GetAccessTokenAsync();

    Task<string> CreateOrderAsync();

    Task<string> GetOrderAsync(string orderId);

    Task<string> CaptureOrderAsync(string orderId);

    Task<string> GetCaptureIdAsync(string orderId);

    Task<string> RefundCaptureAsync(string captureId);
}
