import { describe, expect, it } from 'vitest'
import {
  ApiError,
  describeFetchError,
  unreachableMessage,
} from '../api/projects'

describe('describeFetchError', () => {
  it.each([
    [
      'an unreachable API',
      new TypeError('Failed to fetch'),
      unreachableMessage,
    ],
    [
      'a response to show as is',
      new ApiError(409, 'A project with this name already exists.'),
      'A project with this name already exists.',
    ],
    ['any other error', new Error('Unable to load projects.'), 'Fallback.'],
    ['something thrown that is not an error', 'oops', 'Fallback.'],
  ])('describes %s', (_case, error, message) => {
    expect(describeFetchError(error, 'Fallback.')).toBe(message)
  })
})
