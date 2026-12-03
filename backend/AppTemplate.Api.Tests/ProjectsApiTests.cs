using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;

namespace AppTemplate.Api.Tests;

// The project's validation messages, over HTTP. ProjectsControllerTests covers the rest of the projects controller.
public class ProjectsApiTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> webFactory = TestApi.Configure(factory);

    [Theory]
    [InlineData("{}")]
    [InlineData("""{ "name": null }""")]
    [InlineData("""{ "name": "" }""")]
    [InlineData("""{ "name": "   " }""")]
    public async Task CreateAndUpdate_RejectAMissingOrBlankName(string json)
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var id = await CreateProjectAsync(client);

        var created = await client.PostAsJsonAsync("/api/projects", JsonNode.Parse(json));
        var updated = await client.PutAsJsonAsync($"/api/projects/{id}", JsonNode.Parse(json));

        await AssertValidationErrorsAsync(created, new() { ["name"] = ["Project name is required."] });
        await AssertValidationErrorsAsync(updated, new() { ["name"] = ["Project name is required."] });
        var project = Assert.Single((await GetJsonAsync(client, "/api/projects")).AsArray())!;
        Assert.Equal("Daily", (string?)project["name"]);
    }

    [Fact]
    public async Task CreateAndUpdate_RejectANameOver200Characters()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var id = await CreateProjectAsync(client);
        var name = new string('a', 201);

        var created = await client.PostAsJsonAsync("/api/projects", new { name });
        var updated = await client.PutAsJsonAsync($"/api/projects/{id}", new { name });

        await AssertValidationErrorsAsync(created, new() { ["name"] = ["Project name must be 200 characters or fewer."] });
        await AssertValidationErrorsAsync(updated, new() { ["name"] = ["Project name must be 200 characters or fewer."] });
        var project = Assert.Single((await GetJsonAsync(client, "/api/projects")).AsArray())!;
        Assert.Equal("Daily", (string?)project["name"]);
    }

    [Fact]
    public async Task Create_AcceptsA200CharacterName()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var name = new string('a', 200);

        var response = await client.PostAsJsonAsync("/api/projects", new { name });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.Equal(name, (string?)(await response.Content.ReadFromJsonAsync<JsonNode>())!["name"]);
    }

    // The name's rules are attributes on the request, which is what puts them in the OpenAPI document.
    [Fact]
    public async Task TheOpenApiDocument_SaysTheNameIsRequired_AndGivesItsMaximumLength()
    {
        using var client = webFactory.CreateClient();

        var document = await GetJsonAsync(client, "/openapi/v1.json");

        var request = document["components"]!["schemas"]!["ProjectRequest"]!;
        Assert.Equal("name", (string?)Assert.Single(request["required"]!.AsArray()));
        Assert.Equal(200, (int)request["properties"]!["name"]!["maxLength"]!);
    }

    private static async Task<int> CreateProjectAsync(HttpClient client)
    {
        var response = await client.PostAsJsonAsync("/api/projects", new { name = "Daily" });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (int)(await response.Content.ReadFromJsonAsync<JsonNode>())!["id"]!;
    }

    private static async Task<JsonNode> GetJsonAsync(HttpClient client, string url)
    {
        var response = await client.GetAsync(url);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonNode>())!;
    }

    private static async Task AssertValidationErrorsAsync(HttpResponseMessage response, Dictionary<string, string[]> expected)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ValidationProblem>();
        Assert.Equal(
            expected.OrderBy(error => error.Key, StringComparer.Ordinal),
            problem!.Errors.OrderBy(error => error.Key, StringComparer.Ordinal));
    }

    private sealed record ValidationProblem(string Title, Dictionary<string, string[]> Errors);
}
