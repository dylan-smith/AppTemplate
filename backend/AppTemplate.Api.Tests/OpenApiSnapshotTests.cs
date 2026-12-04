using System.Runtime.CompilerServices;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;

namespace AppTemplate.Api.Tests;

// The API's contract is committed as openapi.snapshot.json, so a change to a request or response shape shows as a
// diff in the pull request that makes it.
public class OpenApiSnapshotTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private const string SnapshotFileName = "openapi.snapshot.json";
    private const string UpdateVariable = "UPDATE_OPENAPI_SNAPSHOT";

    // Run from the repo root.
    private const string UpdateCommand =
        $"dotnet test backend/AppTemplate.Api.Tests --filter {nameof(OpenApiSnapshotTests)} -e {UpdateVariable}=true";

    private static readonly JsonSerializerOptions SnapshotFormat = new()
    {
        WriteIndented = true,
        NewLine = "\n",
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
    };

    private readonly WebApplicationFactory<Program> webFactory = TestApi.Configure(factory);

    [Fact]
    public async Task TheOpenApiDocument_MatchesTheSnapshot()
    {
        using var client = webFactory.CreateClient();
        var served = Format(await client.GetStringAsync("/openapi/v1.json"));
        var path = SnapshotPath();

        if (string.Equals(Environment.GetEnvironmentVariable(UpdateVariable), "true", StringComparison.OrdinalIgnoreCase))
        {
            await File.WriteAllTextAsync(path, served);
            return;
        }

        Assert.True(File.Exists(path), $"There is no snapshot at {path}. Write it from the repo root:\n  {UpdateCommand}");

        // The snapshot is formatted the same way before comparing, so its line endings and key order don't matter.
        var snapshot = Format(await File.ReadAllTextAsync(path));

        Assert.True(served == snapshot, DifferenceMessage(snapshot, served));
    }

    // Sorted keys and one value per line, so one contract change makes a small diff.
    private static string Format(string json)
    {
        return Sorted(JsonNode.Parse(json))!.ToJsonString(SnapshotFormat) + "\n";
    }

    private static JsonNode? Sorted(JsonNode? node)
    {
        return node switch
        {
            JsonObject jsonObject => new JsonObject(jsonObject
                .OrderBy(property => property.Key, StringComparer.Ordinal)
                .Select(property => KeyValuePair.Create(property.Key, Sorted(property.Value)))),
            JsonArray array => new JsonArray([.. array.Select(Sorted)]),
            _ => node?.DeepClone(),
        };
    }

    private static string DifferenceMessage(string snapshot, string served)
    {
        var snapshotLines = snapshot.Split('\n');
        var servedLines = served.Split('\n');
        var line = 0;

        while (line < snapshotLines.Length && line < servedLines.Length && snapshotLines[line] == servedLines[line])
        {
            line++;
        }

        return $"""
            The OpenAPI document the API serves differs from {SnapshotFileName}, first at line {line + 1}:
              snapshot: {snapshotLines.ElementAtOrDefault(line)?.Trim() ?? "(end of file)"}
              served:   {servedLines.ElementAtOrDefault(line)?.Trim() ?? "(end of file)"}
            If the contract change is intended, rewrite the snapshot from the repo root and commit it:
              {UpdateCommand}
            """;
    }

    // The snapshot is read from, and rewritten in, the source folder beside this file.
    private static string SnapshotPath([CallerFilePath] string testFile = "")
    {
        return Path.Join(Path.GetDirectoryName(testFile), SnapshotFileName);
    }
}
