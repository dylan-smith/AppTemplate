using System.ComponentModel.DataAnnotations;

namespace AppTemplate.Api.Contracts;

/// <summary>
/// A project to save. The contract can express each of its rules, so they are attributes here: they are checked
/// before the controller runs, and the OpenAPI document shows them.
/// </summary>
public class ProjectRequest
{
    [Required(ErrorMessage = "Project name is required.")]
    [MaxLength(200, ErrorMessage = "Project name must be {1} characters or fewer.")]
    public string Name { get; set; } = string.Empty;
}
