using System.Net.Http.Headers;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace AppTemplate.Api.Tests;

// Runs the real API in-process for tests that go over HTTP.
internal static class TestApi
{
    // The API runs on the in-memory database unless it's given a SQL Server connection string. The setting is made
    // here, not left to the environment, so a machine that turns it off (the dev container does) can't point the
    // tests at a real database.
    public static WebApplicationFactory<Program> Configure(
        WebApplicationFactory<Program> factory,
        bool allowTestSignIn = true,
        string serviceToken = "",
        string? sqlConnectionString = null)
    {
        return factory.WithWebHostBuilder(builder =>
        {
            builder
                .UseEnvironment("Development")
                .UseSetting("UseInMemoryDatabase", (sqlConnectionString is null).ToString())
                .UseSetting("Authentication:AllowTestSignIn", allowTestSignIn.ToString())
                .UseSetting("Authentication:ServiceToken", serviceToken);

            if (sqlConnectionString is not null)
            {
                builder.UseSetting("ConnectionStrings:AppTemplate", sqlConnectionString);
            }
        });
    }

    public static HttpClient CreateClient(WebApplicationFactory<Program> webFactory, string? token)
    {
        var client = webFactory.CreateClient();

        if (token is not null)
        {
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        }

        return client;
    }

    // Signs in as a new test user. The database is shared by every test using the factory, so each test
    // gets a user, and so projects, of its own.
    public static HttpClient SignInAsNewUser(WebApplicationFactory<Program> webFactory, string name = "Tester")
    {
        return CreateClient(webFactory, $"test:{name} {Guid.NewGuid()}");
    }
}
