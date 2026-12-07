import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { trackEvent, trackException } from '../telemetry'
import {
  jsonResponse,
  mockFetch,
  unreachable,
  unreachableMessage,
} from '../test/mockFetch'
import { signInForEachTest } from '../test/projectFixtures'
import { renderAt } from '../test/renderAt'
import ProjectDetailPage from './ProjectDetailPage'

vi.mock('../telemetry', () => ({
  trackEvent: vi.fn(),
  trackException: vi.fn(),
  trackPageView: vi.fn(),
}))

signInForEachTest()

describe('project page', () => {
  it('shows the project with its name ready to edit', async () => {
    mockFetch(async () => jsonResponse({ id: 7, name: 'Website Redesign' }))

    renderAt('/projects/7')

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Website Redesign' }),
      ).toBeInTheDocument()
    })
    expect(screen.getByLabelText(/Project name/)).toHaveValue(
      'Website Redesign',
    )
    expect(
      screen.getByRole('link', { name: '← Back to projects' }),
    ).toHaveAttribute('href', '/')
  })

  it("shows the not found page when the project doesn't exist", async () => {
    mockFetch(async () => new Response(null, { status: 404 }))

    renderAt('/projects/7')

    await waitFor(() => {
      expect(
        screen.getByText(
          "That project doesn't exist. It may have been deleted.",
        ),
      ).toBeInTheDocument()
    })
  })

  // What counts as an id is in parseId.test.ts.
  it('shows the not found page for an id that is not one, without calling the API', () => {
    mockFetch(async () => jsonResponse({}))

    renderAt('/projects/abc')

    expect(
      screen.getByRole('heading', { name: 'Page not found' }),
    ).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('shows error message when the API is unreachable', async () => {
    mockFetch(unreachable)

    renderAt('/projects/7')

    await waitFor(() => {
      expect(screen.getByText(unreachableMessage)).toBeInTheDocument()
    })
  })

  it('renames the project', async () => {
    const user = userEvent.setup()
    const fetchMock = mockFetch(async (_url, init) =>
      init?.method === 'PUT'
        ? jsonResponse({ id: 7, name: 'Website Redesign 2026' })
        : jsonResponse({ id: 7, name: 'Website Redesign' }),
    )

    renderAt('/projects/7')
    const input = await screen.findByLabelText(/Project name/)

    await user.clear(input)
    await user.type(input, ' Website Redesign 2026 ')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Website Redesign 2026' }),
      ).toBeInTheDocument()
    })
    const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')
    expect(put?.[0]).toMatch(/\/api\/projects\/7$/)
    expect(put?.[1]?.body).toBe(
      JSON.stringify({ name: 'Website Redesign 2026' }),
    )
    expect(trackEvent).toHaveBeenCalledWith('ProjectUpdated')
  })

  it("shows the API's message when renaming to a name already in use", async () => {
    const user = userEvent.setup()
    mockFetch(async (_url, init) =>
      init?.method === 'PUT'
        ? jsonResponse(
            { message: 'A project with this name already exists.' },
            409,
          )
        : jsonResponse({ id: 7, name: 'Website Redesign' }),
    )

    renderAt('/projects/7')
    const input = await screen.findByLabelText(/Project name/)

    await user.clear(input)
    await user.type(input, 'Sump survey')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => {
      expect(
        screen.getByText('A project with this name already exists.'),
      ).toBeInTheDocument()
    })
    expect(
      screen.getByRole('heading', { name: 'Website Redesign' }),
    ).toBeInTheDocument()
    expect(trackException).not.toHaveBeenCalled()
  })

  it('deletes the project and goes back to the list', async () => {
    const user = userEvent.setup()
    let deleted = false
    const fetchMock = mockFetch(async (url, init) => {
      if (init?.method === 'DELETE') {
        deleted = true
        return new Response(null, { status: 204 })
      }
      return /\/api\/projects$/.test(url)
        ? jsonResponse(deleted ? [] : [{ id: 7, name: 'Website Redesign' }])
        : jsonResponse({ id: 7, name: 'Website Redesign' })
    })

    renderAt('/projects/7')
    await user.click(await screen.findByRole('button', { name: 'Delete' }))

    await waitFor(() => {
      expect(screen.getByText('No projects yet.')).toBeInTheDocument()
    })
    const deleteCall = fetchMock.mock.calls.find(
      ([, init]) => init?.method === 'DELETE',
    )
    expect(deleteCall?.[0]).toMatch(/\/api\/projects\/7$/)
    expect(trackEvent).toHaveBeenCalledWith('ProjectDeleted')
  })

  it('shows error message when deleting fails', async () => {
    const user = userEvent.setup()
    mockFetch(async (_url, init) =>
      init?.method === 'DELETE'
        ? new Response(null, { status: 500 })
        : jsonResponse({ id: 7, name: 'Website Redesign' }),
    )

    renderAt('/projects/7')
    await user.click(await screen.findByRole('button', { name: 'Delete' }))

    await waitFor(() => {
      expect(screen.getByText('Unable to delete project.')).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: 'Delete' })).toBeEnabled()
  })

  it('shows what the route puts below the project, and takes a changed project back', async () => {
    const user = userEvent.setup()
    mockFetch(async () => jsonResponse({ id: 7, name: 'Website Redesign' }))

    renderAt('/projects/7', [
      {
        path: 'projects/:id',
        element: (
          <ProjectDetailPage>
            {(project, onProjectChange) => (
              <button
                type="button"
                onClick={() => onProjectChange({ ...project, name: 'Renamed' })}
              >
                Rename {project.name}
              </button>
            )}
          </ProjectDetailPage>
        ),
      },
    ])
    await user.click(
      await screen.findByRole('button', { name: 'Rename Website Redesign' }),
    )

    expect(screen.getByRole('heading', { name: 'Renamed' })).toBeInTheDocument()
  })
})
