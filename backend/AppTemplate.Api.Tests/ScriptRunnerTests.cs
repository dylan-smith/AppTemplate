using AppTemplate.Database;

namespace AppTemplate.Api.Tests;

public class ScriptRunnerTests
{
    [Fact]
    public void ReadVariables_SplitsEachIntoItsNameAndValue()
    {
        var variables = ScriptRunner.ReadVariables(["AppUserName=apptemplate-pr-12", "AppSid=1b2c"]);

        Assert.Equal(2, variables.Count);
        Assert.Equal("apptemplate-pr-12", variables["AppUserName"]);
        Assert.Equal("1b2c", variables["AppSid"]);
    }

    [Fact]
    public void ReadVariables_KeepsAnEqualsSignInAValue()
    {
        var variables = ScriptRunner.ReadVariables(["Filter=a=b"]);

        Assert.Equal("a=b", variables["Filter"]);
    }

    [Theory]
    [InlineData("AppUserName")]
    [InlineData("=apptemplate-pr-12")]
    public void ReadVariables_Throws_ForAVariableWithoutANameAndValue(string variable)
    {
        var exception = Assert.Throws<ArgumentException>(() => ScriptRunner.ReadVariables([variable]));

        Assert.Contains($"'{variable}'", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void Run_Throws_ForAMalformedVariable_BeforeConnecting()
    {
        // The connection string names no server, so reaching the database would fail differently.
        Assert.Throws<ArgumentException>(() => ScriptRunner.Run("missing.sql", "Server=;", ["AppUserName"]));
    }
}
