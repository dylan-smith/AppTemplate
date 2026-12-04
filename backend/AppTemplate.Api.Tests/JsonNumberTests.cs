using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;

namespace AppTemplate.Api.Tests;

// A number is a JSON number, in a request and in the OpenAPI document. No request of the API's own has a number
// yet, so these tests add an endpoint that takes one to the real API.
public class JsonNumberTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> webFactory = TestApi.Configure(factory)
        .WithWebHostBuilder(builder => builder.ConfigureServices(services =>
            services.AddControllers().AddApplicationPart(typeof(JsonNumberTestController).Assembly)));

    [Fact]
    public async Task ANumber_IsAccepted()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);

        var response = await PostAsync(client, """{ "count": 12 }""");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(12, (int)(await response.Content.ReadFromJsonAsync<JsonNode>())!["count"]!);
    }

    [Fact]
    public async Task ANumberSentAsText_IsAValidationError()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);

        var response = await PostAsync(client, """{ "count": "12" }""");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<JsonNode>();
        Assert.Contains("$.count", problem!["errors"]!.AsObject().Select(error => error.Key));
    }

    [Fact]
    public async Task TheOpenApiDocument_DescribesANumberAsANumberOnly()
    {
        using var client = webFactory.CreateClient();

        var document = await client.GetFromJsonAsync<JsonNode>("/openapi/v1.json");

        var count = document!["components"]!["schemas"]![nameof(JsonNumberTestRequest)]!["properties"]!["count"]!;
        Assert.Equal("""{"type":"integer","format":"int32"}""", count.ToJsonString());
    }

    private static Task<HttpResponseMessage> PostAsync(HttpClient client, string json)
    {
        return client.PostAsJsonAsync(JsonNumberTestController.Route, JsonNode.Parse(json));
    }
}

public class JsonNumberTestRequest
{
    public int Count { get; set; }
}

[ApiController]
[Route(Route)]
public class JsonNumberTestController : ControllerBase
{
    internal const string Route = "/api/json-number-test";

    [HttpPost]
    public ActionResult<JsonNumberTestRequest> Post(JsonNumberTestRequest request)
    {
        return Ok(request);
    }
}
