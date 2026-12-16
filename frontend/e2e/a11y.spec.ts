import AxeBuilder from '@axe-core/playwright'
import { postProject } from './api'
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

    const results = await new AxeBuilder({ page }).analyze()

    expect(results.violations).toEqual([])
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
      const results = await new AxeBuilder({ page }).analyze()

      expect(results.violations).toEqual([])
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

    const results = await new AxeBuilder({ page }).analyze()

    expect(results.violations).toEqual([])
  })
})
