using FundRise.Core.Constants;
using FundRise.Core.DTOs;
using FundRise.Core.DTOs.Users;
using FundRise.Core.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FundRise.API.Controllers;

[ApiController]
[Route("api/admin/users")]
[Authorize(Policy = Policies.AdminOnly)]
public class AdminUsersController(
    IAdminUserService adminUserService) : ControllerBase
{
    [HttpGet]
    [EndpointSummary("List and search users (Admin)")]
    [ProducesResponseType(
        typeof(PagedResult<AdminUserResponse>), 200)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    public async Task<ActionResult<PagedResult<AdminUserResponse>>> GetAll(
        [FromQuery] string? search = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 50);

        var response = await adminUserService
            .GetAllAsync(search, page, pageSize);

        return Ok(response);
    }

    [HttpPut("{id:int}/role")]
    [EndpointSummary("Assign a role to a user (Admin)")]
    [ProducesResponseType(typeof(AdminUserResponse), 200)]
    [ProducesResponseType(400)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    [ProducesResponseType(404)]
    public async Task<ActionResult<AdminUserResponse>> AssignRole(
        int id, AssignRoleRequest request)
    {
        var response = await adminUserService
            .AssignRoleAsync(id, request);

        return Ok(response);
    }

    [HttpPatch("{id:int}/deactivate")]
    [EndpointSummary("Deactivate a user account (Admin)")]
    [ProducesResponseType(typeof(AdminUserResponse), 200)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    [ProducesResponseType(404)]
    public async Task<ActionResult<AdminUserResponse>> Deactivate(
        int id)
    {
        var response = await adminUserService
            .DeactivateAsync(id);

        return Ok(response);
    }
}