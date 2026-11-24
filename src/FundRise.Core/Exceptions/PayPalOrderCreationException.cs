namespace FundRise.Core.Exceptions;

public class PayPalOrderCreationException(string message)
    : Exception(message)
{
}