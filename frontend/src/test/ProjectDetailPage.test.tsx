import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { trackEvent, trackException } from '../telemetry'
import {
  jsonResponse,
  mockFetch,
  unreachable,
  unreachableMessage,
} from './mockFetch'
import { signInForEachTest } from './projectFixtures'
import { renderAt } from './renderAt'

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

  it.each(['abc', '0', '-1', '1.5'])(
    'shows the not found page for the id %j without calling the API',
    (id) => {
      mockFetch(async () => jsonResponse({}))

      renderAt(`/projects/${id}`)

      expect(
        screen.getByRole('heading', { name: 'Page not found' }),
      ).toBeInTheDocument()
      expect(fetch).not.toHaveBeenCalled()
    },
  )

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
})
