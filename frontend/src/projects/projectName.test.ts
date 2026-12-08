import { describe, expect, it } from 'vitest'
import { checkProjectName } from './projectName'

describe('checkProjectName', () => {
  it.each([
    ['Website Redesign', 'Website Redesign'],
    ['  Website Redesign  ', 'Website Redesign'],
    ['a', 'a'],
  ])('reads %j as the name %j', (typed, name) => {
    expect(checkProjectName(typed)).toEqual({ name })
  })

  it.each([[''], ['   '], ['\t']])('asks for a name when it is %j', (typed) => {
    expect(checkProjectName(typed)).toEqual({
      message: 'Project name is required.',
    })
  })
})
