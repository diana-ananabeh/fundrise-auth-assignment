using FundRise.Core.Entities;

namespace FundRise.Core.Service;

public interface IPdfReceiptService
{
    byte[] GenerateReceipt(Pledge pledge);
}