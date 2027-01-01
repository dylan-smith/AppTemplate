<h1 align="center"><img src="images/logo.svg" alt="AppTemplate" width="240"></h1>

[![CI](https://github.com/dylan-smith/AppTemplate/actions/workflows/ci.yml/badge.svg)](https://github.com/dylan-smith/AppTemplate/actions/workflows/ci.yml)

A new app built from a starter template. So far it is a skeleton that keeps each user's list of projects, built with:
- **Backend:** ASP.NET Core Web API (.NET 10) + Entity Framework Core + SQL Server
- **Frontend:** React 19 + TypeScript (Vite + Material UI)

## Features

- Sign in with a Google account; each user only sees their own projects
- Create, rename, and delete projects
- Enforces unique project names for each user
- RESTful API with OpenAPI support

## Prerequisites

- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [Node.js](https://nodejs.org/) (LTS recommended)
- [npm](https://www.npmjs.com/)
- SQL Server (optional — an in-memory database is used by default in development)

## Local Development Setup

### Backend

```bash
cd backend/AppTemplate.Api
dotnet run
```

The API starts at `http://localhost:5269` by default. In development mode an in-memory database is used automatically (configured in `appsettings.Development.json`). The OpenAPI document is served at `/openapi/v1.json`, and you can explore the API interactively with Scalar at `/scalar` (e.g. `http://localhost:5269/scalar`). Both are available in every environment, including production.

To use SQL Server for local development instead, set `UseInMemoryDatabase` to `false` and update the connection string in `backend/AppTemplate.Api/appsettings.Development.json`.

### Frontend

```bash
cd frontend
npm ci
npm run dev
```

The frontend dev server starts at `http://localhost:5173`. Set the `VITE_API_BASE_URL` environment variable if your backend runs on a different URL.

### Sign-in

Every API endpoint except `/health`, `/openapi/v1.json` and `/scalar` needs a signed-in user, sent as a bearer token. Projects belong to the user who created them, and nobody else can see or change them. The API knows three kinds of token:

- **Google ID tokens**: the frontend signs in with [Google Identity Services](https://developers.google.com/identity/gsi/web) and sends the ID token Google gives it. The API checks it against Google's keys and the OAuth client ID in `Authentication:Google:ClientId`. The frontend shows the Google button when `VITE_GOOGLE_CLIENT_ID` is set at build time. Google only accepts the origins registered on the OAuth client, so this is used in production (and locally if you set both values and `http://localhost:5173` is registered).
- **Test sign-in** (`test:<name>`): signs in as any name with no password, each name with its own data. It's on when `Authentication:AllowTestSignIn` is `true`, which `appsettings.Development.json`, the E2E tests and PR previews set; production never does. The frontend shows the test sign-in form in the Vite dev server and in builds with `VITE_ENABLE_TEST_SIGN_IN=true`.
- **The service token**: the secret in `Authentication:ServiceToken` signs in as one service user, so the production smoke tests and the Generate Load workflow can use the API. It's off when empty.

Locally, `dotnet run` and `npm run dev` need nothing more: sign in with the test sign-in form. To call the API from Scalar or curl, add a header such as `Authorization: Bearer test:Me`.

### Dev Container

The repo includes a dev container (`.devcontainer/`) with everything preinstalled: .NET 10, Node 24, Playwright Chromium, the Azure CLI with Bicep, the GitHub CLI and Claude Code. It also runs a SQL Server 2022 container next to the app. Open the repo in VS Code and choose **Dev Containers: Reopen in Container**, or open it in GitHub Codespaces. Docker is required locally.

When the container is created it restores packages, installs the frontend dependencies and Playwright, and runs the DbUp migrations against the SQL container. Inside the container:

- `dotnet run` for the API uses the SQL container by default (`UseInMemoryDatabase=false` and `ConnectionStrings__AppTemplate` are set as container environment variables). Set `UseInMemoryDatabase=true` to use the in-memory database instead.
- The database lives in a named Docker volume, so data persists across container rebuilds. To apply new migrations, re-run `dotnet run --project backend/AppTemplate.Database -- "$ConnectionStrings__AppTemplate"`.
- The E2E tests always run the API in-memory, because they delete existing projects. Playwright never reuses an API that is already running, so stop your dev API before running `npm run test:e2e`, or Playwright fails because port 5269 is taken. To run them on other ports, set `E2E_API_PORT` and `E2E_WEB_PORT` (see `docs/agents/parallel-work.md`).
- Sign in to `az`, `gh` and `claude` yourself inside the container. Claude Code's config is stored in a named volume, so you only need to sign in once.

## Common Tasks

### Running Backend Tests

```bash
cd backend/AppTemplate.Api.Tests
dotnet test
```

Docker must be running: the SQL Server tests (`SqlServerTests.cs`) start a SQL Server container for the run. In the
dev container, which has no Docker, they use its SQL Server instead, through `SqlTests__ConnectionString`, with a
database of their own (`AppTemplateTests`).

### Linting the Frontend

```bash
cd frontend
npm run lint
```

### Building the Frontend for Production

```bash
cd frontend
npm run build
```

The output is written to `frontend/dist`.

### Previewing the Production Build

```bash
cd frontend
npm run build && npm run preview
```

## Deployment

1. **Backend** — Publish the API with `dotnet publish -c Release` from `backend/AppTemplate.Api`. Deploy the output to any host that supports .NET 10 (Azure App Service, Docker, etc.). Configure the `ConnectionStrings:AppTemplate` setting to point to your production SQL Server instance and set `UseInMemoryDatabase` to `false`. Set `Authentication:Google:ClientId` to your Google OAuth client ID (see [Sign-in](#sign-in)), and `Authentication:ServiceToken` if anything needs to call the API without a person signing in. If the frontend will be served from a different origin than the API, also configure `Cors:AllowedOrigins` to include the production frontend URL(s) so the browser can call the API.

   **Application Insights** — The API automatically sends telemetry to Azure Application Insights when a connection string is available. Set the `APPLICATIONINSIGHTS_CONNECTION_STRING` environment variable (or the `AzureMonitor:ConnectionString` app setting) to your Application Insights connection string. When using Azure App Service, you can connect Application Insights directly from the Azure Portal, which sets `APPLICATIONINSIGHTS_CONNECTION_STRING` automatically. Telemetry is silently disabled when neither value is configured (e.g. during local development).

2. **Frontend** — Run `npm run build` in `frontend` and serve the contents of `frontend/dist` with any static file host (Azure Storage Account static website, Nginx, etc.). Set `VITE_API_BASE_URL` to the production API URL and `VITE_GOOGLE_CLIENT_ID` to the Google OAuth client ID before building. When using a different origin for the frontend, make sure the backend `Cors:AllowedOrigins` setting includes that frontend URL. Serve `index.html`, `sw.js` and `manifest.webmanifest` with `Cache-Control: no-cache` (and the manifest as `application/manifest+json`) so browsers pick up new versions; the hashed files under `assets/` can be cached for a long time. `npm run deploy` (`.github/scripts/deploy-frontend.sh`) does this for the Azure Storage static website. To take the service worker back out of users' browsers, deploy a build with `selfDestroying: true` in `vite.config.ts` rather than just removing the plugin.

   **Application Insights** — The frontend sends page views, exceptions, API calls and project events to Application Insights using the Application Insights JavaScript SDK when `VITE_APPINSIGHTS_CONNECTION_STRING` is set at build time (CI reads it from the API's `APPLICATIONINSIGHTS_CONNECTION_STRING` app setting, so both report to the same resource). API calls carry a W3C `traceparent` header, so each browser request and the API request it triggers share one operation in Application Insights. The SDK sets `ai_user` and `ai_session` cookies to count users and sessions. Telemetry is disabled when the variable isn't set (local development, unit tests and E2E runs).

## Project Structure

```
AppTemplate/
├── backend/
│   ├── AppTemplate.Api/          # ASP.NET Core Web API
│   ├── AppTemplate.Database/     # Database CLI project for migrations
│   └── AppTemplate.Api.Tests/    # xUnit backend tests
├── frontend/                    # React + TypeScript (Vite)
├── infra/                       # Bicep Infrastructure as Code
│   ├── main.bicep               # Root Bicep template
│   ├── main.bicepparam          # Example parameter values
│   └── modules/                 # Reusable Bicep modules
├── CONTRIBUTING.md
├── SECURITY.md
├── LICENSE
└── README.md
```

## Run Playwright E2E tests

Playwright automatically starts the backend and frontend servers when tests run.
Before running tests for the first time, install dependencies and the test browser:

```bash
cd frontend
npm ci
npx playwright install chromium --with-deps
```

Then run the tests (this builds the frontend and launches both servers automatically):

```bash
npm run test:e2e
```

To run tests with the interactive UI:
```bash
npm run test:e2e:ui
```

## Azure Deployment

The CI workflow (`.github/workflows/ci.yml`) includes deployment jobs that run after all checks pass. Production deployment only runs on pushes to `main`; pull requests get a throwaway [preview environment](#pr-preview-environments) instead.

### Infrastructure as Code

All Azure resources are defined using [Bicep](https://learn.microsoft.com/en-us/azure/azure-resource-manager/bicep/overview) templates located in the `infra/` directory:

```
infra/
├── main.bicep           # Root template — wires all modules together
├── main.bicepparam      # Production parameter values (resource names, regions, SKUs)
├── preview.bicep        # A pull request's preview environment (see PR preview environments)
├── preview.bicepparam   # Preview parameter values
├── preview-shared.bicep # The App Service plan and SQL server every preview shares
├── preview-shared.bicepparam # Their parameter values
├── modules/
│   ├── alerts.bicep     # Alert rules, action group, availability test, Slack notifier and budget
│   ├── appservice.bicep # App Service Plan + App Service (Linux/.NET 10) and its app settings
│   ├── monitoring.bicep # Log Analytics Workspace + Application Insights
│   ├── sql.bicep        # Azure SQL Server (Entra-only auth) + Basic tier Database and its diagnostic logs
│   ├── storage.bicep    # Storage Account for the frontend static website and its custom domain
│   └── workbook.bicep   # "AppTemplate Health" Azure Monitor Workbook
└── workbooks/
    └── health.workbook.json # Workbook content, with placeholder tokens for resource IDs
```

The `deploy-infrastructure` CI job runs `infra/main.bicep` on every push to `main`, ensuring the Azure environment is always in sync with the declared configuration. All other deployment jobs depend on this job.

The template owns **all** App Service app settings (connection string, CORS origin, Application Insights), so add new settings in `infra/modules/appservice.bicep` rather than in the portal — anything set by hand is removed on the next deployment. The static website (`$web` container, `index.html` documents) is a data-plane setting that ARM can't manage, so CI enables it with `az storage blob service-properties update`.

The **AppTemplate Health** workbook (Application Insights → Workbooks, or in the resource group) shows API, frontend and infrastructure health on one page. It combines Application Insights telemetry, App Service and SQL logs from the workspace, and platform metrics for the App Service, SQL database and Storage account. Its **Overview** tab starts with any active alerts and shows the `/health` availability test results. Its **Overall** tile is the worst of the colored tiles, so it answers "is the app healthy?" at a glance. Exceptions only count against health when they need attention: API exceptions logged below Error (such as retried SQL connections while the database resumes), automated test traffic (smoke tests and Generate Load, which run in headless Chrome) and browser network errors the user recovered from are counted as expected, and the exception tables give the reason for each. Its **Alerts** tab shows how often each alert rule fired, when, and how long it took to resolve, for up to the last 30 days (how long Azure keeps fired alerts). Budget notifications are listed separately there because they come from Cost Management. Its **Costs** tab shows this month's spend and forecast against the monthly budget, with a daily actual-and-forecast chart, then what the resource group costs in total, by service, by day and by resource, from Azure Cost Management (viewers need at least Reader on the resource group). Its **Investigate** tab links to the portal tools, logs and deployment history to check when digging into an incident, and says where to look when each alert fires. Its Application Insights time charts mark each backend deployment with the release annotation `azure/webapps-deploy` adds (green for success, red for a failed deployment). The workbook is also owned by the template, so edits made only in the portal are overwritten on the next deployment. To change it, edit it in the portal, copy the JSON from **Edit → Advanced Editor**, swap the resource IDs and site URLs back to the `__*__` tokens listed in `infra/modules/workbook.bicep`, and commit it to `infra/workbooks/health.workbook.json`.

To put some data on the workbook, run the **Generate Load** workflow (`.github/workflows/load-test.yml`) from the Actions tab and choose how many minutes it should run. It drives real browsers through the frontend and calls the API directly, including a few requests that fail on purpose, and deletes every project it created. It uses the `production` environment, so it can only run from `main`.

#### Alerts

`infra/modules/alerts.bicep` defines the alerts. They all notify the **AppTemplate-Alerts** action group, which sends an email and an Azure mobile app push to `alertEmail` (set in `infra/main.bicepparam`). When the `SLACK_WEBHOOK_URL` secret is set, it also posts to Slack through the **AppTemplate-SlackAlerts** Logic App. Metric and log alerts also send a message when they resolve. Each Slack message says what was measured against the threshold (or Azure's own explanation for resource health), links to the resource, the alert and the health workbook, and, when it fires, lists numbered **What to do** steps for investigating and fixing it. The steps live next to each rule in `alerts.bicep` (`steps`, or `alertSteps` for rules that aren't metric alerts), so update them when a rule or the workbook changes.

| Alert | Fires when | Sev |
|-------|------------|-----|
| API down | The availability test on `{api}/health` (one location, every 15 minutes) fails 3 of its last 4 runs, after 30 to 45 minutes of downtime | 1 |
| Resource health | Azure reports the App Service, database or storage account unavailable or degraded | 1 |
| API server errors | More than 5 HTTP 5xx responses in 15 minutes | 2 |
| API dependency failures | More than 10 failed backend dependency calls (mostly SQL) in 15 minutes | 2 |
| Browser errors | More than 5 frontend exceptions in an hour | 2 |
| Browser API call failures | More than 5 failed API calls from the frontend in an hour | 2 |
| CPU quota | More than 45 of the F1 plan's 60 daily CPU minutes used in 24 hours (the app stops when they run out) | 2 |
| SQL DTU | The database averages more than 80% of its Basic tier's 5 DTUs over 30 minutes | 2 |
| Frontend storage availability | Blob storage less than 99% available over an hour | 2 |
| Slow API | Average response time over 5 seconds for 30 minutes (at least 10 requests, not counting deployment calls) | 3 |
| Slow page loads | 75th percentile page load over 4 seconds in 6 hours (at least 5 loads) | 3 |
| SQL storage | Database over 80% of its maximum size | 3 |
| Failure anomalies | Application Insights smart detection sees an unusual rise in failures | 3 |
| Monthly budget | Resource group costs pass 80% of `monthlyBudget`, or are forecast to pass 100% | — |

`/health` doesn't check the database, so **API down** reports the API on its own. A backend deployment turns the availability test off while it has the API paused and back on when it finishes, so a deployment doesn't fire **API down**. If a deployment leaves the API paused, the test is still turned back on so the alert fires.

To set up Slack, create a Slack app with an **Incoming Webhook** for the alerts channel and save the webhook URL as the `SLACK_WEBHOOK_URL` repository secret. The next deployment creates the Logic App. To get push notifications, sign in to the Azure mobile app as `alertEmail`. To check the whole chain, open the action group in the portal and choose **Test**.

When the `ALERT_INVESTIGATION_TOKEN` secret is set too, Claude investigates every fired alert and posts what it finds in the same Slack channel. See [Alert Investigation](#alert-investigation).

Azure won't move a budget's start date once it exists, so `budgetStartDate` in `infra/main.bicepparam` stays fixed at the month the budget was first deployed. A new environment should set it to the first of the month it's created in.

#### Deploying Infrastructure Manually

To preview or apply infrastructure changes outside of CI, log in to Azure (`az login`, with MFA), set the runtime connection string and the sign-in settings, and run:

```powershell
$env:AZURE_SQL_CONNECTION_STRING = '<connection string>'
$env:GOOGLE_CLIENT_ID = '<Google OAuth client ID>'
$env:APPTEMPLATE_SERVICE_TOKEN = '<service token>'

# Preview — should show no Create/Delete against the existing resources
az deployment group what-if --resource-group AppTemplate --template-file infra/main.bicep --parameters infra/main.bicepparam

# Apply
az deployment group create --resource-group AppTemplate --template-file infra/main.bicep --parameters infra/main.bicepparam
```

#### Identities & Permissions

The template doesn't manage identities, role assignments or database users, so a new environment needs these set up by hand. The exception is [PR preview environments](#pr-preview-environments): the `deploy-preview` job creates each preview web app's database user itself.

| Identity | Grants |
|----------|--------|
| `apptemplate-deploy` (user-assigned managed identity, `AZURE_CLIENT_ID`) | Federated credential for subject `repo:dylan-smith@1508559/AppTemplate@<repo id>:environment:production`; **Contributor** on the resource group; **Storage Blob Data Owner** on the frontend storage account (static website setup, `npm run deploy` and database backup uploads use `--auth-mode login`); `db_owner` database user (runs the migrations and pre-migration backups) |
| `apptemplate-pr-whatif` (user-assigned managed identity, `AZURE_WHATIF_CLIENT_ID`) | Federated credential for subject `repo:dylan-smith@1508559/AppTemplate@<repo id>:pull_request`; custom **AppTemplate What-If Reader** role (`*/read`, `Microsoft.Resources/deployments/validate/action`, `Microsoft.Resources/deployments/whatIf/action`, `Microsoft.Resources/deployments/write`) on the resource group |
| `apptemplate-alert-investigator` (user-assigned managed identity, `AZURE_ALERT_INVESTIGATOR_CLIENT_ID`) | Federated credential for subject `repo:dylan-smith@1508559/AppTemplate@<repo id>:environment:alert-investigation`; **Reader**, **Monitoring Reader**, **Log Analytics Reader** and **Cost Management Reader** on the resource group; **Monitoring Reader** on the subscription (Service Health events). Read-only, used by the alert investigation workflow |
| App Service system-assigned identity | `db_datareader` + `db_datawriter` database user (the API's runtime connection) |
| `apptemplate-preview-deploy` (user-assigned managed identity, `AZURE_PREVIEW_CLIENT_ID`) | Federated credential for subject `repo:dylan-smith@1508559/AppTemplate@<repo id>:pull_request`; **Contributor** and **Storage Blob Data Owner** on the `AppTemplate-Preview` resource group; Entra admin of the preview SQL server (set by `infra/preview-shared.bicep`, so it can run migrations on and create users in every preview database). Deploys [PR preview environments](#pr-preview-environments), so it must have no rights outside that resource group: PR branches control the workflow that uses it |
| Preview web app system-assigned identities | `db_datareader` + `db_datawriter` user in the PR's database, created by the `deploy-preview` job |

GitHub issues OIDC tokens for this repo with immutable-ID subjects (`<repo id>` is the repository's numeric ID, from `gh api repos/dylan-smith/AppTemplate --jq .id`), so federated credentials must use the portal's **Other issuer** scenario (issuer `https://token.actions.githubusercontent.com`) rather than the GitHub Actions template. Create the database users as the SQL Entra admin, e.g. `CREATE USER [apptemplate-deploy] FROM EXTERNAL PROVIDER; ALTER ROLE db_owner ADD MEMBER [apptemplate-deploy];`.

#### PR Preview Environments

Every pull request from this repository that is based on `main` (not forks, and not opened by Dependabot) is deployed to a preview environment of its own, so the change can be tried before it's merged. A pull request stacked on another one's branch isn't deployed, so a stack doesn't fill the shared plan: once the one below it has merged and GitHub has moved it onto `main`, its next push (such as **Update branch**) deploys it. The `deploy-preview` job in `ci.yml` runs once the backend and frontend builds pass, and posts (then keeps updating) a **Preview environment** comment on the PR with the frontend and API links, the deployed commit and the time. It's done when the comment says **Ready**, which is after the smoke tests have passed against the preview. Only the run for the PR's latest commit deploys, and only while the PR is open, so an older run that finishes its builds late doesn't overwrite a newer deployment. `.github/workflows/preview-cleanup.yml` deletes the environment when the PR is closed or merged, then sweeps the resource group for previews of other closed PRs whose own deletion failed. It runs only on PR events, because the preview identity only trusts pull request tokens.

Previews live in the `AppTemplate-Preview` resource group and are kept cheap by sharing the fixed-cost resources. The shared ones are defined by `infra/preview-shared.bicep`, which each deployment applies from the PR's base branch, so a PR can't change them for every other preview (a change to them reaches previews once it's merged). Each PR's own resources are defined by `infra/preview.bicep`.

| Resource | Shared or per PR | Notes |
|----------|------------------|-------|
| App Service plan `AppTemplate-Preview-Plan` | Shared | Free (F1) Linux plan: 60 CPU minutes a day, 1 GB and at most 10 web apps, shared by every preview. When the minutes run out, every preview stops until the next day. `appServicePlanSku` in `preview-shared.bicepparam` can raise it to B1 |
| SQL server `apptemplate-preview-sql` | Shared | Entra-only auth; the `apptemplate-preview-deploy` identity is its Entra admin (set by `preview-shared.bicep`) |
| Web app `apptemplate-pr-<N>` | Per PR | Same settings as production minus Application Insights (telemetry is off). The API URL has a random suffix, so take it from the PR comment |
| Database `AppTemplate-pr-<N>` | Per PR | Serverless, auto-pauses after an hour, is reset to sample projects on every deployment (see below). It costs about $0.25 an hour while active and nothing while paused; the [SQL free offer](https://learn.microsoft.com/azure/azure-sql/database/free-offer) is off (`useFreeLimit` in `preview.bicepparam`) because in this subscription it only works in West US 2 |
| Storage account `apptemplatepr<N><suffix>` | Per PR | Static website, deployed exactly like production. Storage account names are unique across Azure, so the name ends with 5 characters derived from the resource group |

The first request after a while can take a minute while the app and database start. Each deployment runs the PR's migrations against its database, then creates the web app's database user from its managed identity's client ID (`.github/scripts/preview-db-user.sql`), so no database users are set up by hand. A deployment still running for the PR finishes before a newer push deploys (closing the PR cancels it). The database is recreated empty when a migration script it already ran has been edited, or its last migration run didn't finish (`.github/scripts/preview-migrations.sh`); otherwise it's kept, and scripts added since run against it. Previews have no Google sign-in (Google won't accept their origins), so they use test sign-in instead. Every deployment then deletes the projects of the test user **Preview User** (the name the sign-in page suggests) and adds the sample projects in `.github/scripts/preview-seed-data.json`, through the API; edit that file to change them. So each push starts the preview over from the sample data, and anything reviewers changed as Preview User is lost; projects made under other names are kept. The `migrations` tag is carried through each Bicep deployment, which would otherwise replace it. If a preview is still broken, close and reopen the PR.

To preview the templates by hand (needs rights on the `AppTemplate-Preview` resource group):

```powershell
az deployment group what-if --resource-group AppTemplate-Preview --template-file infra/preview-shared.bicep --parameters infra/preview-shared.bicepparam

$env:PREVIEW_PR_NUMBER = '1'  # any PR number; what-if doesn't change anything
az deployment group what-if --resource-group AppTemplate-Preview --template-file infra/preview.bicep --parameters infra/preview.bicepparam
```

Setting up previews for a new environment: create the `AppTemplate-Preview` resource group, the `apptemplate-preview-deploy` identity and its grants (see [Identities & Permissions](#identities--permissions)), put the identity's object ID in `preview-shared.bicepparam` (`sqlEntraAdminObjectId`) and its client ID in the `AZURE_PREVIEW_CLIENT_ID` repository variable. The first deployment creates the plan and SQL server.

### Deployment Architecture

| Component | Azure Service | Endpoint |
|-----------|--------------|----------|
| Backend API | Azure App Service (Linux/.NET 10) | `https://apptemplate-<generated>.azurewebsites.net` |
| Frontend | Azure Storage Account (static website) | `https://apptemplateweb.<zone>.web.core.windows.net`, or the custom domain once one is set |
| Database | Azure SQL Basic tier database (5 DTU, 2 GB, always on; Entra-only auth) | — |
| Monitoring | Log Analytics + Application Insights (App Service HTTP/console/app/platform logs and SQL errors, timeouts, blocks, deadlocks and automatic tuning go to the `AppTemplate` workspace), plus the **AppTemplate Health** workbook | — |

### Custom Domain

No custom domain is set yet: `frontendCustomDomain` in `infra/main.bicepparam` is empty, so the frontend is served on the storage account's web endpoint. To serve it on a domain such as `apptemplate.example.com`, set `frontendCustomDomain` to it. The storage account's static website can't serve a custom domain over HTTPS by itself, so Cloudflare proxies the domain to it and serves it over HTTPS. Bicep registers the domain on the storage account, so the static website answers requests for it, and allows it in the API's CORS origins next to the web endpoint, which keeps working. The API stays on its `azurewebsites.net` URL, because the Free (F1) App Service plan doesn't support custom domains.

Before the first deployment with the domain (Azure checks it then, and the deployment fails if it can't), set up the domain's zone in Cloudflare:

| Type | Name | Target | Proxy status |
|------|------|--------|--------------|
| CNAME | `asverify.apptemplate` | `asverify.apptemplateweb.<zone>.web.core.windows.net` | DNS only |
| CNAME | `apptemplate` | `apptemplateweb.<zone>.web.core.windows.net` | Proxied |

- Keep the `asverify` record, since every deployment sends the domain again.
- A root domain (`example.com`) works too, although Microsoft's documentation says a storage account doesn't take one: name the records `asverify` and `@`. Cloudflare flattens the CNAME on the root, and Azure checks the domain through `asverify.example.com`. A storage account takes one custom domain, so send `www` to the root with a proxied `www` CNAME and a redirect rule (**Rules → Redirect Rules**).
- Under **Rules → Configuration Rules**, add a rule for hostname `apptemplate.example.com` that sets **SSL** to **Full**. The storage account's certificate is for `*.web.core.windows.net`, so **Full (strict)** fails, and **Flexible** connects over HTTP, which the storage account refuses.
- Turn on **SSL/TLS → Edge Certificates → Always Use HTTPS**, since Google sign-in needs HTTPS.
- In the Google Cloud console, add `https://apptemplate.example.com` to the OAuth client's **Authorized JavaScript origins**, or Google sign-in won't load there.

### Database Backups

Before running migrations, the `deploy-backend` job exports the database to a BACPAC and uploads it to the private `db-backups` container in the `apptemplateweb` storage account. It does this on every deploy, including the daily scheduled run. Files are named `AppTemplate-<UTC timestamp>-<commit>.bacpac`. A lifecycle management rule deletes backups older than `backupRetentionDays` (30 days, set in `infra/main.bicepparam`). If the backup fails, the migrations don't run.

To restore, import a backup into a **new** database, check it, then point the app at it or swap the names:

```powershell
az storage blob list --auth-mode login --account-name apptemplateweb --container-name db-backups --output table
az storage blob download --auth-mode login --account-name apptemplateweb --container-name db-backups --name <file>.bacpac --file backup.bacpac
sqlpackage /Action:Import /SourceFile:backup.bacpac /TargetServerName:apptemplate-sql.database.windows.net /TargetDatabaseName:AppTemplate-Restored /UniversalAuthentication:True
```

The Azure SQL built-in point-in-time restore (7 days) is still available for restoring to a moment between backups.

### Database Access From Deployments

Both SQL servers' firewalls only let in addresses inside Azure (the `AllowAllWindowsAzureIps` rule), which covers the web apps. The `deploy-backend` and `deploy-preview` jobs also connect from the GitHub runner, for the backup, the migrations and the preview's database user, and GitHub runs some jobs on runners outside Azure. Those fail with `Client with IP address '...' is not allowed to access the server`.

So before those steps, `.github/scripts/sql-firewall.sh` checks whether the runner can connect. If the server turns it away, the script adds a firewall rule for the runner's address, named `github-<job>-<run ID>-<attempt>`, waits for it to take effect, and removes it when the steps are done. A runner inside Azure connects straight away and nothing is changed. The deploy identities' **Contributor** role covers changing the rules.

Signing in is the other thing that differs on those runners. The Database CLI signs in with the job's `az` login wherever it runs, so it also runs the preview's database user script (`--run-script`). `sqlcmd`, which `azure/sql-action` uses, doesn't: it first asks the host's metadata service for a managed identity token, and on a runner outside Azure that request is refused and `sqlcmd` gives up.

A job that's killed before it removes its rule leaves the rule behind. It only lets in that one address, and the server still needs an Entra sign-in. Delete it in the portal or with `az sql server firewall-rule delete`.

### Required GitHub Variables

| Variable | Description |
|----------|-------------|
| `AZURE_CLIENT_ID` | Client ID of the `apptemplate-deploy` managed identity (for OIDC login) |
| `AZURE_TENANT_ID` | Azure Active Directory tenant ID |
| `AZURE_SUBSCRIPTION_ID` | Azure subscription ID |
| `AZURE_RESOURCE_GROUP` | Azure resource group containing all resources |
| `AZURE_BACKEND_APP_NAME` | Name of the Azure App Service for the backend |
| `AZURE_BACKEND_URL` | Public URL of the backend API (e.g. `https://apptemplate-api.azurewebsites.net`) |
| `AZURE_STORAGE_ACCOUNT_NAME` | Name of the Azure Storage Account used to host the frontend static website |
| `GOOGLE_CLIENT_ID` | Client ID of the Google OAuth web client used for sign-in. The infrastructure deployment gives it to the API, and the frontend build embeds it (it isn't secret) |

All other resource names, regions and SKUs live in `infra/main.bicepparam`.

The `infrastructure-what-if` and `deploy-preview` PR jobs (and `preview-cleanup.yml`) don't use the `production` environment, so they only see **repository-level** variables. Define these at repository level (the environment can keep its own copies):

| Variable | Description |
|----------|-------------|
| `AZURE_WHATIF_CLIENT_ID` | Client ID of the read-only managed identity used for PR what-if previews |
| `AZURE_PREVIEW_CLIENT_ID` | Client ID of the `apptemplate-preview-deploy` managed identity that deploys and deletes PR preview environments |
| `AZURE_TENANT_ID` | Azure Active Directory tenant ID |
| `AZURE_SUBSCRIPTION_ID` | Azure subscription ID |
| `AZURE_RESOURCE_GROUP` | Azure resource group containing all resources |

The what-if identity is a user-assigned managed identity with a federated credential for this repository's `pull_request` tokens and a custom role on the resource group limited to `*/read`, `Microsoft.Resources/deployments/validate/action`, `Microsoft.Resources/deployments/whatIf/action` and `Microsoft.Resources/deployments/write` (needed for nested module deployments; it can't write any resource).

### Required GitHub Secrets

| Secret | Description |
|--------|-------------|
| `AZURE_SQL_CONNECTION_STRING` | SQL Server connection string used at runtime and for migrations (applied to the App Service by the Bicep deployment) |
| `APPTEMPLATE_SERVICE_TOKEN` | Secret token (at least 32 characters) that signs in as the service user. The infrastructure deployment gives it to the API, and the production smoke tests and the Generate Load workflow send it. Store it in the `production` environment |
| `SLACK_WEBHOOK_URL` | Optional. Slack incoming webhook URL that alerts post to. Without it, alerts only go to email and the Azure mobile app |
| `CLAUDE_CODE_OAUTH_TOKEN` | Claude Code OAuth token (from `claude setup-token`) used by the CI failure investigation, alert investigation and PR branch update workflows |
| `ALERT_INVESTIGATION_TOKEN` | Optional. Fine-grained personal access token for this repository only, with **Actions: Read and write**. The infrastructure deployment gives it to the Slack Logic App, which uses it to start the alert investigation workflow. Without it (or `SLACK_WEBHOOK_URL`), alerts aren't investigated |
| `AUTOMERGE_TOKEN` | Personal access token with write access to contents, pull requests and workflows. The Dependabot workflows use it to comment, the CI failure investigation workflow uses it to push fix branches and open PRs (so CI runs on them), and the PR branch update workflow uses it to push each PR's base branch into it (so CI runs, and the PRs stacked on it are updated in turn), which GitHub refuses without the workflows permission when the base branch changed a workflow file |

### PR Branch Updates

When a branch changes, `.github/workflows/update-pr-branches.yml` merges it into every open pull request that is based on it and doesn't have its latest commit, and pushes the merge, which starts CI on the PR as any push does. For most PRs that branch is `main`; for a PR stacked on another PR, it is that PR's branch. The pushed merge is itself a change to a branch, so it updates the PRs stacked on that one in turn, all the way up the stack. It does the same for a single pull request based on `main` when that one is opened or reopened, so one whose branch started from an old `main` doesn't wait for the next change. A pull request retargeted to `main` (as GitHub does to a stacked PR when the PR below it merges) starts a run for that pull request too, though no retarget has run it yet. When the merge conflicts, Claude Code resolves the conflicts, runs the checks for what the merge touched and commits the merge. It's pushed only if the merge is committed, the branch still has all of its own commits, and no conflict markers are left. Otherwise the branch is left as it was: the PR gets a comment asking for the conflicts to be resolved by hand when Claude tried and failed, and otherwise only GitHub's conflict mark shows them.

It skips fork PRs, Dependabot PRs (see `dependabot-rebase.yml`) and any PR whose branch is `main`, so it never pushes `main`. The push is never forced, so a commit pushed to the branch while the update ran isn't overwritten: that update fails, and the next change to the base branch (or a manual run of the workflow on it) tries again.

The update on opening, reopening or retargeting uses the `pull_request_target` trigger, which GitHub blocks on public repositories by default: a blocked run fails at startup without running a job. So the repository needs an Actions policy (**Settings > Actions > Policies**) that targets `.github/workflows/update-pr-branches.yml` and allows `pull_request_target`, along with `push` and `workflow_dispatch`. Without one, only a change to a branch updates the pull requests based on it.

### CI Failure Investigation

When CI fails on a pull request, `.github/workflows/ci-failure-investigation.yml` runs Claude Code to investigate. If a code change fixes the failure, Claude opens a separate PR from a `claude/ci-fix/` branch, based on the failing PR's branch, and never pushes to the failing branch itself. Either way, it comments on the failing PR with the root cause and what it did. It skips fork PRs, Dependabot PRs and its own `claude/ci-fix/` PRs. CI runs on pull requests into any branch, so the stacked fix PRs are checked too.

### Alert Investigation

When an alert fires (not when it resolves) or a budget alert is sent, the **AppTemplate-SlackAlerts** Logic App posts the alert to Slack, adds a note that Claude is investigating, and starts `.github/workflows/alert-investigation.yml` with the alert payload. Claude Code reads the alert rule in `infra/modules/alerts.bicep`, queries Application Insights, Log Analytics, metrics, the activity log, resource health and costs, and checks recent deployments and Generate Load runs. It then posts a follow-up in the same channel with its verdict: for a real problem, the steps to fix it; for a false positive, the change to the rule (threshold, window, filter or query) that would stop it firing falsely. If Claude can't finish, or the Logic App can't start the workflow (for example because the token expired), Slack gets a message saying so.

Claude only has read access: the `apptemplate-alert-investigator` identity can't change Azure resources, and its GitHub token can only read the repository. It never sees the Slack webhook either: it uploads its findings as an artifact, and a separate job on a fresh runner posts them. The Logic App hides its HTTP actions' inputs (the webhook URL and GitHub token) from its run history.

To set it up:

1. Create the `apptemplate-alert-investigator` identity and its roles (see [Identities & Permissions](#identities--permissions)).
2. Create a GitHub environment named `alert-investigation`, restrict its deployment branches to `main`, and add the `AZURE_ALERT_INVESTIGATOR_CLIENT_ID` variable to it. The workflow also uses the repository-level `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID` and `AZURE_RESOURCE_GROUP` variables.
3. Save a fine-grained personal access token as the `ALERT_INVESTIGATION_TOKEN` secret (see [Required GitHub Secrets](#required-github-secrets)), and renew it before it expires. The next deployment adds it to the Logic App.

To try it, choose **Test** on the **AppTemplate-Alerts** action group, or run **Alert Investigation** from the Actions tab and paste an alert payload, such as the trigger body of a Logic App run.

### Environment

The workflow uses the `production` GitHub Environment for all deployments. Configure the `production` environment in your repository settings to enable approval gates and environment-specific secrets, and restrict its deployment branches to `main` so pull requests can't use its credentials or secrets.

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines on how to get started.

Use the provided templates when opening issues or pull requests:

- [Bug Report](https://github.com/dylan-smith/AppTemplate/issues/new?template=bug_report.md)
- [Feature Request](https://github.com/dylan-smith/AppTemplate/issues/new?template=feature_request.md)
- [Enhancement](https://github.com/dylan-smith/AppTemplate/issues/new?template=enhancement.md)

Pull requests should follow the [PR template](./.github/PULL_REQUEST_TEMPLATE.md) project before requesting review.

## Security

To report a security vulnerability, see [SECURITY.md](SECURITY.md).

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.
