namespace FundRise.Core.DTOs.Notifications;

public record NotificationDto(
    int Id,
    string Title,
    string Message,
    string? Link,
    bool IsRead,
    DateTime CreatedAt);

public record UnreadCountDto(int UnreadCount);
