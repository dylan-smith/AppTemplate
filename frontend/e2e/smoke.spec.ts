import { test, expect, type Page } from '@playwright/test'

// The token the signed-in smoke test uses: the service token in production, and a test sign-in elsewhere, where
// test sign-in is turned on.
const authToken = process.env.SMOKE_AUTH_TOKEN ?? 'test:Smoke User'

// Saves a session the way the frontend does after signing in (see src/auth/session.ts), before the page loads.
async function signIn(page: Page) {
  await page.addInitScript((token) => {
    localStorage.setItem(
      'apptemplate.session',
      JSON.stringify({ token, name: 'Smoke Test', provider: 'service' }),
    )
  }, authToken)
}

test('smoke: app loads and asks the user to sign in', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'AppTemplate' })).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Sign in', exact: true }),
  ).toBeVisible()
})

// Saving, reloading and deleting a project proves that the deployed API reaches its database and can write to it.
// Whether the database scripts and the API's model agree is checked earlier, by the backend's SQL Server tests
// (SqlServerTests.cs).
test('smoke: can create, open, and delete a project', async ({ page }) => {
  const projectName = `Smoke Test ${Date.now()}`
  await signIn(page)

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'AppTemplate' })).toBeVisible()

  // Create a project
  await page.getByLabel('Project name').fill(projectName)
  await page.getByRole('button', { name: 'Create project' }).click()

  const projectLink = page.getByRole('link', {
    name: projectName,
    exact: true,
  })
  const deleteButton = page.getByRole('button', { name: 'Delete' })

  try {
    // Verify it appears in the list, then open it. Reloading checks the host serves the deep link.
    await projectLink.click()
    await expect(
      page.getByRole('heading', { name: projectName, exact: true }),
    ).toBeVisible()
    await page.reload()
    await expect(
      page.getByRole('heading', { name: projectName, exact: true }),
    ).toBeVisible()
  } finally {
    // Best-effort cleanup so we don't leave data behind if the test fails mid-run
    await deleteButton.click().catch(() => {})
  }

  await expect(
    page.getByRole('heading', { name: 'Create project' }),
  ).toBeVisible()
  await expect(projectLink).toBeHidden()
})
