import type { userEvent } from '@testing-library/user-event'

// Replaces what is in a field with text, as pasting it would: one change, and so one render of the screen, in place
// of one for each key that typing it costs. Use it to enter a value, and user.type or user.keyboard only when the
// test is about the keys pressed.
export async function fill(
  user: ReturnType<typeof userEvent.setup>,
  field: HTMLElement,
  text: string,
) {
  await user.clear(field)
  await user.paste(text)
}
