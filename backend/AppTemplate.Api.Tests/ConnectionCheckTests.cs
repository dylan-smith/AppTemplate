using AppTemplate.Database;

namespace AppTemplate.Api.Tests;

public class ConnectionCheckTests
{
    [Fact]
    public void ReadRejection_FindsTheServerAndTheAddressTheFirewallTurnedAway()
    {
        const string message =
            "Cannot open server 'apptemplate-preview-sql' requested by the login. Client with IP address '20.1.2.3' "
            + "is not allowed to access the server. To enable access, use the Azure Management Portal or run "
            + "sp_set_firewall_rule on the master database to create a firewall rule for this IP address or address "
            + "range. It may take up to five minutes for this change to take effect.";

        var rejection = ConnectionCheck.ReadRejection(message);

        Assert.Equal(("apptemplate-preview-sql", "20.1.2.3"), rejection);
    }

    [Fact]
    public void ReadRejection_ReturnsNull_ForAMessageThatNamesNoAddress()
    {
        var rejection = ConnectionCheck.ReadRejection("Database 'AppTemplate' on server 'apptemplate-sql' is not currently available.");

        Assert.Null(rejection);
    }
}
