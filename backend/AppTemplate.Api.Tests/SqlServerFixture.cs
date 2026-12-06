extern alias Database;

using Database::AppTemplate.Database;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.SqlClient;
using Testcontainers.MsSql;

namespace AppTemplate.Api.Tests;

// One SQL Server for the whole run, migrated by the DbUp scripts, with the API running on it. The server is a container,
// unless SqlTests__ConnectionString names one: the dev container has SQL Server but no Docker. Either way the tests get
// a database of their own, and never the app's.
public sealed class SqlServerFixture : IAsyncLifetime, IDisposable
{
    private const string DatabaseName = "AppTemplateTests";

    // The image the dev container runs.
    private const string Image = "mcr.microsoft.com/mssql/server:2022-latest";

    // Api is built from this one. xUnit calls Dispose after DisposeAsync.
    private readonly WebApplicationFactory<Program> factory = new();

    private MsSqlContainer? container;

    public string ConnectionString { get; private set; } = string.Empty;

    public WebApplicationFactory<Program> Api { get; private set; } = null!;

    public async Task InitializeAsync()
    {
        var server = Environment.GetEnvironmentVariable("SqlTests__ConnectionString");

        if (string.IsNullOrWhiteSpace(server))
        {
            container = new MsSqlBuilder(Image).Build();
            await container.StartAsync();
            server = container.GetConnectionString();
        }

        ConnectionString = new SqlConnectionStringBuilder(server) { InitialCatalog = DatabaseName }.ConnectionString;

        // A server that outlives the run keeps the last run's database, so start again from no tables.
        await DropDatabaseAsync(server);
        RunMigrations();

        Api = TestApi.Configure(factory, sqlConnectionString: ConnectionString);
    }

    public async Task DisposeAsync()
    {
        await Api.DisposeAsync();

        if (container is not null)
        {
            await container.DisposeAsync();
        }
    }

    public void Dispose()
    {
        factory.Dispose();
    }

    public void RunMigrations()
    {
        DbUpRunner.Run(ConnectionString);
    }

    // Every row of the query, each as its columns' values joined into one line.
    public async Task<List<string>> QueryRowsAsync(string sql)
    {
        await using var connection = new SqlConnection(ConnectionString);
        await connection.OpenAsync();
        await using var command = new SqlCommand(sql, connection);
        await using var reader = await command.ExecuteReaderAsync();

        var rows = new List<string>();
        while (await reader.ReadAsync())
        {
            rows.Add(string.Join(" | ", Enumerable.Range(0, reader.FieldCount).Select(reader.GetValue)));
        }

        return rows;
    }

    private static async Task DropDatabaseAsync(string server)
    {
        var master = new SqlConnectionStringBuilder(server) { InitialCatalog = "master" }.ConnectionString;
        await using var connection = new SqlConnection(master);
        await connection.OpenAsync();
        await using var command = new SqlCommand(
            $"""
            IF DB_ID(N'{DatabaseName}') IS NOT NULL
            BEGIN
                ALTER DATABASE [{DatabaseName}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
                DROP DATABASE [{DatabaseName}];
            END
            """,
            connection);
        await command.ExecuteNonQueryAsync();
    }
}

[CollectionDefinition(Name)]
public sealed class SqlServerGroup : ICollectionFixture<SqlServerFixture>
{
    public const string Name = "SQL Server";
}
