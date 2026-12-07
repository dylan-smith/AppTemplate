import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useBlocker } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { trackPageView } from './telemetry'
import { jsonResponse, mockFetch } from './test/mockFetch'
import { signInForEachTest, waitForLoaded } from './test/projectFixtures'
import { renderAt } from './test/renderAt'

vi.mock('./telemetry', () => ({
  trackEvent: vi.fn(),
  trackException: vi.fn(),
  trackPageView: vi.fn(),
}))

signInForEachTest()

describe('App', () => {
  describe('static content', () => {
    it('renders heading and subtitle', async () => {
      mockFetch(async () => jsonResponse([]))

      renderAt('/')

      expect(
        screen.getByRole('heading', { level: 1, name: 'AppTemplate' }),
      ).toBeInTheDocument()
      expect(
        screen.getByText('A starting point for new apps.'),
      ).toBeInTheDocument()
      await waitForLoaded()
    })

    it('links the logo to the projects page', async () => {
      mockFetch(async () => jsonResponse([]))

      renderAt('/')

      expect(screen.getByRole('link', { name: 'AppTemplate' })).toHaveAttribute(
        'href',
        '/',
      )
      await waitForLoaded()
    })

    it('tracks a page view', async () => {
      mockFetch(async () => jsonResponse([]))

      renderAt('/')

      expect(trackPageView).toHaveBeenCalledTimes(1)
      await waitForLoaded()
    })

    it('shows the not found page for an unknown address', () => {
      mockFetch(async () => jsonResponse([]))

      renderAt('/nowhere')

      expect(
        screen.getByRole('heading', { name: 'Page not found' }),
      ).toBeInTheDocument()
      expect(fetch).not.toHaveBeenCalled()
    })
  })

  describe('navigation', () => {
    it('lets a page block leaving it', async () => {
      const user = userEvent.setup()
      mockFetch(async () => jsonResponse([]))
      function UnsavedPage() {
        const blocker = useBlocker(true)
        return <p>Blocker {blocker.state}</p>
      }

      renderAt('/unsaved', [{ path: 'unsaved', element: <UnsavedPage /> }])
      await user.click(screen.getByRole('link', { name: 'AppTemplate' }))

      expect(screen.getByText('Blocker blocked')).toBeInTheDocument()
      expect(fetch).not.toHaveBeenCalled()
    })

    it('tracks a page view for each navigation', async () => {
      const user = userEvent.setup()
      mockFetch(async (url) =>
        /\/api\/projects$/.test(url)
          ? jsonResponse([])
          : jsonResponse({ id: 7, name: 'Website Redesign' }),
      )

      renderAt('/projects/7')
      await user.click(
        await screen.findByRole('link', { name: '← Back to projects' }),
      )
      await waitForLoaded()

      expect(trackPageView).toHaveBeenCalledTimes(2)
    })

    it('shows the error fallback when the app throws', () => {
      // React and the router log caught render errors; keep the test output clean.
      vi.spyOn(console, 'error').mockImplementation(() => {})
      mockFetch(async () => jsonResponse([]))
      vi.mocked(trackPageView).mockImplementationOnce(() => {
        throw new Error('boom')
      })

      renderAt('/')

      expect(screen.getByRole('alert')).toHaveTextContent(
        'Something went wrong. Reload the page to try again.',
      )
    })

    it('shows the error fallback when a page throws', () => {
      // React and the router log caught render errors; keep the test output clean.
      vi.spyOn(console, 'error').mockImplementation(() => {})
      mockFetch(async () => jsonResponse([]))
      function BrokenPage(): never {
        throw new Error('boom')
      }

      renderAt('/broken', [{ path: 'broken', element: <BrokenPage /> }])

      expect(screen.getByRole('alert')).toHaveTextContent(
        'Something went wrong. Reload the page to try again.',
      )
    })
  })
})
