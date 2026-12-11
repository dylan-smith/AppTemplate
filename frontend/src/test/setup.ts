import '@testing-library/jest-dom/vitest'
import { vi } from 'vitest'

// user-event waits a setTimeout of `delay` ms after each key and pointer action, 0 by default. On Windows any timeout
// lasts the 15.6ms system timer tick, so typing a form's values spent about a second asleep. Testing Library
// already runs each event in act, so the screen is up to date after each key without the wait, and setup() here
// skips it unless a test asks for a delay. userEvent.click() and the other direct calls still wait, so tests use
// setup().
vi.mock('@testing-library/user-event', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@testing-library/user-event')>()
  const userEvent = {
    ...actual.userEvent,
    setup: (options?: Parameters<typeof actual.userEvent.setup>[0]) =>
      actual.userEvent.setup({ delay: null, ...options }),
  }
  return { ...actual, default: userEvent, userEvent }
})
