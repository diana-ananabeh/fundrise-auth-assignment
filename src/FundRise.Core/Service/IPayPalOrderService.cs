using FundRise.Core.DTOs.Payments;

namespace FundRise.Core.Service;

public interface IPayPalOrderService
{
    Task<PayPalOrderResponse> CreateOrderAsync(decimal amount);
}