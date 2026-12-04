using System.Text.RegularExpressions;
using Microsoft.Data.SqlClient;

namespace AppTemplate.Database;

/// <summary>
/// Tells a deployment whether this machine can connect to the database, so it can let itself through the SQL
/// server's firewall when it can't (see .github/scripts/sql-firewall.sh).
/// </summary>
public static partial class ConnectionCheck
{
    public const int Connected = 0;

    /// <summary>
    /// The server's firewall turned this machine away. The server's name and this machine's address, as the server
    /// saw it, are written to standard output with a space between them.
    /// </summary>
    public const int TurnedAway = 3;

    // Azure SQL's error for a client whose address no firewall rule allows.
    private const int AddressNotAllowed = 40615;

    /// <summary>
    /// Opens a connection and returns <see cref="Connected"/> or <see cref="TurnedAway"/>. Anything else that stops
    /// it is thrown.
    /// </summary>
    public static int Run(string connectionString)
    {
        try
        {
            using var connection = new SqlConnection(connectionString);
            connection.Open();

            return Connected;
        }
        catch (SqlException ex) when (FindRejection(ex) is { } rejection)
        {
            Console.WriteLine($"{rejection.Server} {rejection.Address}");

            return TurnedAway;
        }
    }

    /// <summary>
    /// Reads the server and the address from the firewall's error, which names both: "Cannot open server 'name'
    /// requested by the login. Client with IP address '1.2.3.4' is not allowed to access the server." Returns null
    /// for a message that doesn't.
    /// </summary>
    public static (string Server, string Address)? ReadRejection(string message)
    {
        var rejection = Rejection().Match(message);

        return rejection.Success ? (rejection.Groups["server"].Value, rejection.Groups["address"].Value) : null;
    }

    private static (string Server, string Address)? FindRejection(SqlException exception)
    {
        return exception.Errors
            .Cast<SqlError>()
            .Where(error => error.Number == AddressNotAllowed)
            .Select(error => ReadRejection(error.Message))
            .FirstOrDefault(rejection => rejection is not null);
    }

    [GeneratedRegex(@"server '(?<server>[^']+)'.*IP address '(?<address>[0-9.]+)'", RegexOptions.CultureInvariant | RegexOptions.Singleline)]
    private static partial Regex Rejection();
}
