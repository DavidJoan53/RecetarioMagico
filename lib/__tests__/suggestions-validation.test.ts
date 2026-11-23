import {describe, expect, it} from 'vitest'
import {suggestionList} from '../validation/suggestions'

const valid = {
  name: 'Arroz con tomate',
  reason: 'Usa lo que ya tienes.',
  uses: ['Arroz', 'Tomate'],
  missing: [],
  prepTimeMinutes: 25,
}

const parse = (suggestions: unknown) => suggestionList.safeParse({suggestions})

describe('suggestionList', () => {
  it('accepts a well-formed answer', () => {
    const result = parse([valid])
    expect(result.success).toBe(true)
  })

  it('accepts a dish that needs shopping', () => {
    expect(parse([{...valid, missing: ['Cebolla']}]).success).toBe(true)
  })

  /** An answer with nothing in it is a valid answer, not a malformed one. */
  it('accepts an empty list', () => {
    expect(parse([]).success).toBe(true)
  })

  it('rejects a dish missing a field', () => {
    const {prepTimeMinutes: _, ...incomplete} = valid
    expect(parse([incomplete]).success).toBe(false)
  })

  /** The column behind it is an integer, and the list sorts on it. */
  it('rejects a prep time that is not whole minutes', () => {
    expect(parse([{...valid, prepTimeMinutes: 12.5}]).success).toBe(false)
    expect(parse([{...valid, prepTimeMinutes: '25'}]).success).toBe(false)
  })

  /**
   * The bound is sent to the model as prose and checked again here. Nothing
   * takes no time, and nothing worth suggesting takes ten hours.
   */
  it('rejects a prep time outside a plausible range', () => {
    expect(parse([{...valid, prepTimeMinutes: 0}]).success).toBe(false)
    expect(parse([{...valid, prepTimeMinutes: -5}]).success).toBe(false)
    expect(parse([{...valid, prepTimeMinutes: 10_000}]).success).toBe(false)
    expect(parse([{...valid, prepTimeMinutes: 600}]).success).toBe(true)
  })

  it('rejects names that are not strings', () => {
    expect(parse([{...valid, uses: [{name: 'Arroz'}]}]).success).toBe(false)
  })

  it('rejects anything that is not a list of dishes', () => {
    expect(parse('Arroz con tomate').success).toBe(false)
    expect(suggestionList.safeParse({}).success).toBe(false)
  })
})
