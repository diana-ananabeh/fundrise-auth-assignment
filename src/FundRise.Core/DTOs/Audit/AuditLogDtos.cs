namespace FundRise.Core.DTOs.Audit;

public record AuditLogDto(
    int Id,
    int? UserId,
    string? UserEmail,
    string Action,
    string EntityType,
    int? EntityId,
    string? Details,
    DateTime CreatedAt);

public record AuditLogFilterDto(
    int? UserId = null,
    string? Action = null,
    DateTime? From = null,
    DateTime? To = null,
    int Page = 1,
    int PageSize = 20);
