import { apiBaseUrl } from '../config'
import { apiFetch } from '../api/client'
import { ApiError } from '../api/errors'

export type Project = {
  id: number
  name: string
}

export type ProjectRequest = {
  name: string
}

type ErrorResponse = {
  message?: string
}

const projectsUrl = `${apiBaseUrl}/api/projects`

export async function listProjects(): Promise<Project[]> {
  const response = await apiFetch(projectsUrl)
  if (!response.ok) {
    throw new Error('Unable to load projects.')
  }
  return (await response.json()) as Project[]
}

// Returns null when there's no project with this id.
export async function getProject(id: number): Promise<Project | null> {
  const response = await apiFetch(`${projectsUrl}/${id}`)
  if (response.status === 404) {
    return null
  }
  if (!response.ok) {
    throw new Error('Unable to load project.')
  }
  return (await response.json()) as Project
}

async function saveProject(url: string, method: 'POST' | 'PUT', name: string) {
  const response = await apiFetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name } satisfies ProjectRequest),
  })

  if (response.status === 409) {
    const error = (await response.json()) as ErrorResponse
    throw new ApiError(
      409,
      error.message ?? 'A project with this name already exists.',
    )
  }
  if (!response.ok) {
    throw new Error('Unable to save project.')
  }
  return (await response.json()) as Project
}

export function createProject(name: string) {
  return saveProject(projectsUrl, 'POST', name)
}

export function updateProject(id: number, name: string) {
  return saveProject(`${projectsUrl}/${id}`, 'PUT', name)
}

// A 404 means the project is already gone, which is what the caller wanted.
export async function deleteProject(id: number) {
  const response = await apiFetch(`${projectsUrl}/${id}`, {
    method: 'DELETE',
  })
  if (!response.ok && response.status !== 404) {
    throw new Error('Unable to delete project.')
  }
}
