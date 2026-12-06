using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;

namespace AppTemplate.Api.Tests;

// What only a real database shows, over HTTP with the API on SQL Server: that the DbUp scripts and the EF model agree,
// that the columns hold what the request's rules let through, and what the database itself enforces.
[Collection(SqlServerGroup.Name)]
public class SqlServerTests(SqlServerFixture sql)
{
    // A name at its length limit, in characters the column must hold as Unicode.
    [Fact]
    public async Task Project_WithANameAtItsLimit_IsReadBackAsSent()
    {
        using var client = TestApi.SignInAsNewUser(sql.Api);
        var name = new string('é', 200);

        var created = await PostCreatedAsync(client, "/api/projects", new JsonObject { ["name"] = name });

        var id = (int)created["id"]!;
        var read = await client.GetFromJsonAsync<JsonNode>($"/api/projects/{id}");
        Assert.True(
            JsonNode.DeepEquals(new JsonObject { ["id"] = id, ["name"] = name }, read),
            $"Read back {read?.ToJsonString()}");
    }

    // On SQL Server the duplicate check leaves case to the column's collation.
    [Fact]
    public async Task ProjectName_DifferingOnlyInCaseFromAnother_IsAConflict()
    {
        using var client = TestApi.SignInAsNewUser(sql.Api);
        await PostCreatedAsync(client, "/api/projects", new JsonObject { ["name"] = "Blue Spring" });

        var response = await client.PostAsJsonAsync("/api/projects", new { name = "BLUE spring" });

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    [Fact]
    public async Task RunningTheMigrationsAgain_ChangesNothing()
    {
        using var client = TestApi.SignInAsNewUser(sql.Api);
        await PostCreatedAsync(client, "/api/projects", new JsonObject { ["name"] = "Blue Spring" });
        var before = await SnapshotAsync();

        sql.RunMigrations();

        Assert.Equal(before, await SnapshotAsync());
    }

    private static async Task<JsonNode> PostCreatedAsync(HttpClient client, string url, JsonNode body)
    {
        var response = await client.PostAsJsonAsync(url, body);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonNode>())!;
    }

    // The schema, down to each column's type, size and constraints, the scripts DbUp has run, and how many rows each
    // table has.
    private async Task<List<string>> SnapshotAsync()
    {
        string[] queries =
        [
            """
            SELECT TABLE_NAME, COLUMN_NAME, DATA_TYPE, CHARACTER_MAXIMUM_LENGTH, NUMERIC_PRECISION, NUMERIC_SCALE,
                IS_NULLABLE, COLUMN_DEFAULT
            FROM INFORMATION_SCHEMA.COLUMNS ORDER BY TABLE_NAME, COLUMN_NAME
            """,
            "SELECT name, type, OBJECT_NAME(parent_object_id) FROM sys.objects WHERE is_ms_shipped = 0 ORDER BY name",
            """
            SELECT OBJECT_NAME(object_id), name, is_unique FROM sys.indexes
            WHERE OBJECTPROPERTY(object_id, 'IsMsShipped') = 0 AND name IS NOT NULL ORDER BY name
            """,
            "SELECT ScriptName, Applied FROM SchemaVersions ORDER BY ScriptName",
            "SELECT (SELECT COUNT(*) FROM Users), (SELECT COUNT(*) FROM Projects)",
        ];

        var snapshot = new List<string>();
        foreach (var query in queries)
        {
            snapshot.AddRange(await sql.QueryRowsAsync(query));
        }

        return snapshot;
    }
}
