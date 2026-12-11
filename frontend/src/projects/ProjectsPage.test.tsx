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
import { signInForEachTest, waitForLoaded } from '../test/projectFixtures'
import { renderAt } from '../test/renderAt'
import { fill } from '../test/fill'

vi.mock('../telemetry', () => ({
  trackEvent: vi.fn(),
  trackException: vi.fn(),
  trackPageView: vi.fn(),
}))

signInForEachTest()

describe('projects page', () => {
  it('shows loading state then displays projects as links', async () => {
    mockFetch(async () =>
      jsonResponse([
        { id: 1, name: 'Website Redesign' },
        { id: 2, name: 'Sump survey' },
      ]),
    )

    renderAt('/')

    expect(screen.getByLabelText('Loading')).toBeInTheDocument()

    await waitFor(() => {
      expect(
        screen.getByRole('link', { name: 'Website Redesign' }),
      ).toHaveAttribute('href', '/projects/1')
    })
    expect(screen.getByRole('link', { name: 'Sump survey' })).toHaveAttribute(
      'href',
      '/projects/2',
    )
    expect(screen.queryByLabelText('Loading')).not.toBeInTheDocument()
  })

  it('shows "No projects yet." when the list is empty', async () => {
    mockFetch(async () => jsonResponse([]))

    renderAt('/')

    await waitFor(() => {
      expect(screen.getByText('No projects yet.')).toBeInTheDocument()
    })
  })

  it('shows error message when loading fails', async () => {
    mockFetch(async () => new Response(null, { status: 500 }))

    renderAt('/')

    await waitFor(() => {
      expect(screen.getByText('Unable to load projects.')).toBeInTheDocument()
    })
    expect(trackException).toHaveBeenCalledTimes(1)
  })

  it('shows error message when the API is unreachable', async () => {
    mockFetch(unreachable)

    renderAt('/')

    await waitFor(() => {
      expect(screen.getByText(unreachableMessage)).toBeInTheDocument()
    })
  })

  it('creates a project and reloads the list', async () => {
    const user = userEvent.setup()
    const projects = [{ id: 1, name: 'Website Redesign' }]
    const fetchMock = mockFetch(async (_url, init) => {
      if (init?.method === 'POST') {
        projects.push({ id: 2, name: 'Sump survey' })
        return jsonResponse(projects[1], 201)
      }
      return jsonResponse(projects)
    })

    renderAt('/')
    await waitForLoaded()

    await fill(user, screen.getByLabelText(/Project name/), '  Sump survey  ')
    await user.click(screen.getByRole('button', { name: 'Create project' }))

    await waitFor(() => {
      expect(
        screen.getByRole('link', { name: 'Sump survey' }),
      ).toBeInTheDocument()
    })
    const post = fetchMock.mock.calls.find(
      ([, init]) => init?.method === 'POST',
    )
    expect(post?.[1]?.body).toBe(JSON.stringify({ name: 'Sump survey' }))
    expect(screen.getByLabelText(/Project name/)).toHaveValue('')
    expect(trackEvent).toHaveBeenCalledWith('ProjectCreated')
  })

  it('asks for a name when it is only spaces', async () => {
    const user = userEvent.setup()
    mockFetch(async () => jsonResponse([]))

    renderAt('/')
    await waitForLoaded()

    await fill(user, screen.getByLabelText(/Project name/), '   ')
    await user.click(screen.getByRole('button', { name: 'Create project' }))

    expect(screen.getByText('Project name is required.')).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it("shows the API's message for a duplicate name without reporting it", async () => {
    const user = userEvent.setup()
    mockFetch(async (_url, init) =>
      init?.method === 'POST'
        ? jsonResponse(
            { message: 'A project with this name already exists.' },
            409,
          )
        : jsonResponse([{ id: 1, name: 'Website Redesign' }]),
    )

    renderAt('/')
    await waitForLoaded()

    await fill(user, screen.getByLabelText(/Project name/), 'website redesign')
    await user.click(screen.getByRole('button', { name: 'Create project' }))

    await waitFor(() => {
      expect(
        screen.getByText('A project with this name already exists.'),
      ).toBeInTheDocument()
    })
    expect(trackException).not.toHaveBeenCalled()
    expect(screen.getByLabelText(/Project name/)).toHaveValue(
      'website redesign',
    )
  })

  it('shows error message when saving fails', async () => {
    const user = userEvent.setup()
    mockFetch(async (_url, init) =>
      init?.method === 'POST'
        ? new Response(null, { status: 500 })
        : jsonResponse([]),
    )

    renderAt('/')
    await waitForLoaded()

    await fill(user, screen.getByLabelText(/Project name/), 'Website Redesign')
    await user.click(screen.getByRole('button', { name: 'Create project' }))

    await waitFor(() => {
      expect(screen.getByText('Unable to save project.')).toBeInTheDocument()
    })
    expect(trackException).toHaveBeenCalledTimes(1)
  })
})
