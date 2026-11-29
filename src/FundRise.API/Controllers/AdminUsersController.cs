using FundRise.Core.Constants;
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
    [ProducesResponseType(typeof(List<AdminUserResponse>), 200)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    public async Task<ActionResult<List<AdminUserResponse>>> GetAll(
        [FromQuery] string? search = null)
    {
        var response = await adminUserService.GetAllAsync(search);

        return Ok(response);
    }

    [HttpPut("{id:int}/role")]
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