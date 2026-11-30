namespace FundRise.Core.DTOs.Email;

public record EmailMessageDto(string ToEmail, string Subject, string HtmlBody);
