using System.Runtime.CompilerServices;
using AppTemplate.Database;
using DbUp.Engine.Preprocessors;

namespace AppTemplate.Api.Tests;

// The deploy-preview job runs this script with the Database CLI's --run-script, which replaces each $Name$ with the
// variable of that name, as DbUp does here.
public class PreviewDbUserScriptTests
{
    private const string AppSid = "0f8fad5b-d9cb-469f-a165-70867728950e";

    [Fact]
    public void TheScript_HasAValueForEveryVariable_FromTheOnesTheWorkflowGives()
    {
        var variables = ScriptRunner.ReadVariables(["AppUserName=apptemplate-pr-12", $"AppSid={AppSid}"]);

        var sql = new VariableSubstitutionPreprocessor(variables).Process(File.ReadAllText(ScriptPath()));

        Assert.DoesNotContain("$", sql, StringComparison.Ordinal);
        Assert.Contains("DROP USER [apptemplate-pr-12];", sql, StringComparison.Ordinal);
        Assert.Contains($"CAST('{AppSid}' AS uniqueidentifier)", sql, StringComparison.Ordinal);
    }

    private static string ScriptPath([CallerFilePath] string testFile = "")
    {
        return Path.Join(Path.GetDirectoryName(testFile), "..", "..", ".github", "scripts", "preview-db-user.sql");
    }
}
