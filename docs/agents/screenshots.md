# Screenshots

A pull request that changes the UI shows the change in screenshots in its description. This doc says how to take a
screenshot of a screen of the running app, and how to put it in the description with the `gh` CLI alone.

## Taking a screenshot

Run the app as E2E does, with test sign-in and an in-memory database, and take the screenshot with Playwright's
`screenshot` command. No spec is needed. The ports below are for ticket 67; in a worktree use 20000 and 30000 plus
the ticket's number, as `docs/agents/parallel-work.md` says.

1. **Start the API**, from the repo root, in the background:

   ```bash
   ASPNETCORE_URLS=http://localhost:20067 ASPNETCORE_ENVIRONMENT=Development \
     Cors__AllowedOrigins__0=http://localhost:30067 UseInMemoryDatabase=true Authentication__AllowTestSignIn=true \
     dotnet run --project backend/AppTemplate.Api --no-launch-profile
   ```

2. **Start the frontend**, from `frontend/`, in the background. The dev server turns test sign-in on:

   ```bash
   VITE_API_BASE_URL=http://localhost:20067 npm run dev -- --port 30067 --strictPort
   ```

3. **Sign in.** Write a storage state file, in the ticket's scratch folder (see `parallel-work.md`), that holds a
   test user's session for the frontend's address. A new user has no data, so add what the screen shows through the
   API, with the header `Authorization: Bearer test:Screenshots`.

   ```json
   {
     "cookies": [],
     "origins": [
       {
         "origin": "http://localhost:30067",
         "localStorage": [
           {
             "name": "apptemplate.session",
             "value": "{\"token\":\"test:Screenshots\",\"name\":\"Screenshots\",\"provider\":\"test\"}"
           }
         ]
       }
     ]
   }
   ```

4. **Take it**, from `frontend/`. Get the ids in the page's address from the API, never assume them:
   `curl -H "Authorization: Bearer test:Screenshots" http://localhost:20067/api/projects`. Wait for text the screen
   shows once its data has loaded:

   ```bash
   npx playwright screenshot --load-storage signed-in.json --viewport-size "1280, 800" \
     --wait-for-selector "text=<the project's name>" http://localhost:30067/projects/<id> project-page.png
   ```

   Add `--full-page` for the whole page. Keep the image in the ticket's scratch folder too, and look at it before
   uploading it.

5. **Stop both servers**, and check nothing still listens on the two ports.

A screen that needs clicks or typing first is beyond this command. Take it from a short Playwright script outside the
repo, with the same storage state, rather than a spec in `frontend/e2e/`.

## Putting it in the description

`gh pr create` and `gh pr edit` take `--attach`, which uploads an image as GitHub's comment box does and writes its
URL into the body. It needs push access to the repo and a `gh` new enough to have the flag (`gh pr edit --help`
lists it). See GitHub's
[Attaching files with GitHub CLI](https://docs.github.com/en/github-cli/github-cli/attaching-files-with-github-cli).

1. **Reference the image** in the body file by the path you will attach, where it should appear:

   ```markdown
   ![The project page](PATH/TO/IMAGE)
   ```

2. **Create or edit the pull request** with the body file and the image. Repeat `--attach` for each image:

   ```bash
   gh pr create \
     --title "PULL-REQUEST-TITLE" \
     --body-file PATH/TO/BODY-FILE \
     --attach PATH/TO/IMAGE
   ```

   For a pull request that is already open, `gh pr edit <pr-number> --body-file PATH/TO/BODY-FILE --attach
   PATH/TO/IMAGE`. The reference is rewritten to the uploaded URL. An attached image the body doesn't reference is
   added at the end of the body.
3. **Check** that the body has the URL: `gh pr view <pr-number> --json body`.
