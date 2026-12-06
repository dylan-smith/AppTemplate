import { describe, expect, it } from 'vitest'
import { parseId } from '../pages/parseId'

describe('parseId', () => {
  it.each([
    ['1', 1],
    ['7', 7],
    ['1234567', 1234567],
  ])('reads %j as the id %d', (value, id) => {
    expect(parseId(value)).toBe(id)
  })

  it.each([
    [undefined],
    [''],
    ['abc'],
    ['0'],
    ['-1'],
    ['1.5'],
    ['07'],
    ['1e3'],
    ['+7'],
    [' 7'],
    ['7a'],
  ])('reads %j as no id', (value) => {
    expect(parseId(value)).toBeNull()
  })
})
