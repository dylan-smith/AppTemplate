import { postProject } from './api'
import { expectNoAxeViolations } from './axeScan'
import { test, expect } from './fixtures'
import { projectsApiUrl } from './urls'

test.describe('Accessibility', () => {
  test('main page has no detectable accessibility violations', async ({
    page,
  }) => {
    await page.goto('/')
    await expect(
      page.getByRole('heading', { name: 'AppTemplate' }),
    ).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Create project' }),
    ).toBeVisible()

    await expectNoAxeViolations(page)
  })

  test('project page has no detectable accessibility violations', async ({
    page,
    request,
  }) => {
    const { id, name } = await postProject(request, {
      name: `A11y test project ${Date.now()}`,
    })

    try {
      await page.goto(`/projects/${id}`)
      await expect(page.getByRole('heading', { name })).toBeVisible()
      await expectNoAxeViolations(page)
    } finally {
      await request.delete(`${projectsApiUrl}/${id}`)
    }
  })

  test('not found page has no detectable accessibility violations', async ({
    page,
  }) => {
    await page.goto('/no/such/page')
    await expect(
      page.getByRole('heading', { name: 'Page not found' }),
    ).toBeVisible()

    await expectNoAxeViolations(page)
  })
})
