import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect } from './fixtures'

// The transitions and animations still running that will end: a dialog, menu or panel fading in or out, a button
// changing color. One that repeats without end, such as a spinner, is how the page looks and is left out.
function countEndingAnimations() {
  return document
    .getAnimations()
    .filter(
      (animation) =>
        animation.playState === 'running' &&
        Number.isFinite(animation.effect?.getComputedTiming().endTime),
    ).length
}

// Scans the page once it has stopped moving, and expects no accessibility violations. Colors measured part-way
// through a fade fail the contrast check, and a test's wait for a dialog or menu to be visible is over at the first
// frame of its fade. Every scan goes through here, so none has to wait for its own fade.
export async function expectNoAxeViolations(page: Page) {
  await expect.poll(() => page.evaluate(countEndingAnimations)).toBe(0)
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])
}
