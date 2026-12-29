using FundRise.Core.DTOs.Notifications;
using FundRise.Core.Entities;

namespace FundRise.Core.Mappings;

public static class NotificationMappings
{
    public static NotificationDto ToDto(this Notification notification) =>
        new(
            notification.Id,
            notification.Title,
            notification.Message,
            notification.Link,
            notification.IsRead,
            notification.CreatedAt);
}
