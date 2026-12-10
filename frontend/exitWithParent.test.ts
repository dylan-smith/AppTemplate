// @vitest-environment node
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest'
import { watchParent } from './exitWithParent'

function errorWithCode(code: string) {
  return Object.assign(new Error(code), { code })
}

describe('watchParent', () => {
  let exit: MockInstance<typeof process.exit>

  beforeEach(() => {
    vi.useFakeTimers()
    exit = vi
      .spyOn(process, 'exit')
      .mockImplementation(() => undefined as never)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it.each([
    { check: 'throws ESRCH', error: errorWithCode('ESRCH'), exits: true },
    { check: 'throws EPERM', error: errorWithCode('EPERM'), exits: false },
    { check: 'succeeds', error: undefined, exits: false },
  ])('exits $exits when the parent check $check', ({ error, exits }) => {
    const kill = vi.spyOn(process, 'kill').mockImplementation(() => {
      if (error) throw error
      return true
    })

    watchParent()
    vi.advanceTimersByTime(1000)

    expect(kill).toHaveBeenCalledWith(process.ppid, 0)
    expect(exit).toHaveBeenCalledTimes(exits ? 1 : 0)
  })
})
