# Testing

This doc says which kinds of test this repo has, what each one is for, and how to decide where a new test goes, or
whether to write it at all. The aim is the fewest tests that would catch every bug worth catching: a test that
repeats another one costs upkeep and catches nothing new.

## One behaviour, one test, at the lowest layer

A behaviour is proven once, by the lowest layer that can observe it. A higher layer then proves only that the
pieces are joined up, and doesn't repeat the cases below it.

A good test checks what a caller can observe: the value a function returns, the HTTP response to a request, or
what is on the screen after an action. It doesn't assert on entities, private helpers or component state, so it
survives refactoring.

## The layers

| Layer      | What it proves                                                                         | Where                                                                                   | How many                                                                |
| ---------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Unit       | Edge cases of pure logic: rules, conversions, parsing, index arithmetic                | xUnit calling the class; Vitest importing the module                                    | Rows in a table, one for each boundary                                  |
| API        | What each endpoint does, who may reach it, how JSON is read, that validation is wired  | xUnit over HTTP, with the API in-process on the in-memory database (`TestApi.cs`)       | One for each behaviour, and one rejected request for each endpoint      |
| Route      | What the user sees and does on a screen                                                | Vitest, with the app rendered at a route and `fetch` mocked (`renderAt.tsx`)            | One for each interaction, and no tables of input values                 |
| SQL Server | That the DbUp scripts and the EF model agree, and what only a real database enforces   | xUnit over HTTP, with the API on SQL Server in a container                              | A handful. Add one for a new constraint, or a script that could go wrong |
| E2E        | Journeys through the real API and frontend, accessibility, what only a browser shows   | Playwright in `frontend/e2e`                                                            | About one journey for each feature, and one axe scan for each new state  |
| Smoke      | That a deployment works                                                                | `smoke.spec.ts`, against a pull request's preview and against production                | Two. A feature doesn't add one                                          |

The SQL Server tests are in `SqlServerTests.cs`, and run with the rest of `dotnet test`. `SqlServerFixture.cs` starts
one SQL Server container for the run, which needs Docker, runs the DbUp scripts on it, and starts the API on it. In
the dev container, which has SQL Server but no Docker, `SqlTests__ConnectionString` points the fixture at that server
instead, and it uses a database of its own, `AppTemplateTests`. Every other API test runs on the in-memory database,
whatever the environment says.

## Which layer for a change

- **A rule, a conversion or a calculation** (a validator's limits, a change of units, parsing what was typed,
  reading the id in a URL): unit tests, with every boundary as a row. Add one API or route test that
  shows the rule is wired in, if there isn't one for that endpoint or screen already.
- **A new endpoint, or new behaviour of one**: an API test for what it does, one for another user getting a 404,
  and one rejected request that checks the message's key and that nothing was saved. The rule's other cases are
  unit tests.
- **A new screen, or a new interaction on one**: route tests for what the user sees and does, including what is
  shown when the API rejects, fails or can't be reached. What a function works out from typed text is a unit
  test.
- **A new table, column, constraint or index**: a SQL Server test when the in-memory database can't show the
  mistake: a cascade, a unique index, a precision or length that must match a validator.
- **A new feature as a whole**: one E2E journey a user would recognise, from the first click to seeing the
  result after a reload, and an axe scan of each new screen state, made with `expectNoAxeViolations`
  (`frontend/e2e/axeScan.ts`).
- **Something only a real browser shows** (history, the prompt on closing a tab, a phone-sized screen): E2E.

Logic is easier to unit test when it is a plain function in a file of its own, apart from the component or
controller that calls it. In the frontend that is the rule (see `AGENTS.md`, "Conventions"): a component's logic is
in a hook, and the hook's decisions are plain functions. The functions get unit tests. The hook gets none of its
own, since the route tests of its screen show what it does.

## Naming a test file

A test file's name starts with the name of the file it tests, so the two sort together.

- A unit test is named for its module: `parseId.test.ts` tests `parseId.ts`.
- A route test is named for the page or section it renders: `ProjectsPage.test.tsx`. When a screen's tests are
  split, each file adds the behaviour it covers, such as `ProjectDetailPage.rename.test.tsx`.
- The components and hooks a screen is built from sit in its folder and have no test file of their own. The
  screen's route tests cover them.

## Entering values in a route test

A route test enters a value with `fill` (`src/test/fill.ts`), which replaces what is in the field as one paste.
Typing it with `user.type` re-renders the screen once for each key, which costs seconds on a form with many fields
and proves nothing more. Use `user.type` or `user.keyboard` only when the test is about the keys: Enter, a shortcut,
Tab order, or a key that changes a value by hand.

## Keeping the number down

- Before adding a test, name the bug it would catch that no existing test would. If there isn't one, don't add
  it.
- Add a row to a table before adding a test, and a test to a file before adding a file.
- Don't test glue that only passes values along, what the framework does, a private helper, or the same wording
  in two places.
- When a lower layer starts to cover a behaviour, delete or move the higher test in the same change.
- An E2E test that only repeats a route test, or that stubs the API, belongs in the route tests.
- Coverage is a report for finding branches no test reaches. It has no threshold, and raising it is not a
  reason for a test.
