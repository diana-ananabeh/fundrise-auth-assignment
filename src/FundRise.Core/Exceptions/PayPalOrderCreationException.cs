namespace FundRise.Core.Exceptions;

public class PayPalOrderCreationException(string message)
    : ExternalServiceException(message)
{
}