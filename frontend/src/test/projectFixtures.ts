import { act, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, vi } from 'vitest'
import { setSession } from '../auth/session'

export async function waitForLoaded() {
  await waitFor(() => {
    expect(screen.queryByLabelText('Loading')).not.toBeInTheDocument()
  })
}

// Signs in before each test of the file that calls it, since the app only shows the sign-in page otherwise, and
// signs out and resets the mocks after it. auth.test.tsx covers signing in and out.
export function signInForEachTest() {
  beforeEach(() => {
    setSession({ token: 'test:Tester', name: 'Tester', provider: 'test' })
  })

  afterEach(() => {
    // Signing out re-renders the app if a test left it mounted.
    act(() => setSession(null))
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })
}
