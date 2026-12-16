import type { APIRequestContext } from '@playwright/test'
import type { Project, ProjectRequest } from '../src/projects/api'
import { expect } from './fixtures'
import { projectsApiUrl } from './urls'

// The data a spec makes through the API before it opens a page. The bodies are the frontend's own request types, so
// the typecheck fails on a body that lacks a field the API has come to require.

export async function postProject(
  request: APIRequestContext,
  body: ProjectRequest,
) {
  const response = await request.post(projectsApiUrl, { data: body })
  expect(response.ok()).toBe(true)
  return (await response.json()) as Project
}
