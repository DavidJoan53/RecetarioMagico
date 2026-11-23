import {describe, expect, it} from 'vitest'
import {
  buildSuggestionsPrompt,
  capSuggestions,
  DINNER_WINDOW_DAYS,
  type PantryLine,
  SUGGESTIONS_WANTED,
  windowStart,
} from '../suggestions'

const tomate: PantryLine = {name: 'Tomate', quantity: 200, unit: 'g'}
const arroz: PantryLine = {name: 'Arroz', quantity: null, unit: null}

const promptFor = (
  input: Partial<Parameters<typeof buildSuggestionsPrompt>[0]>,
) =>
  buildSuggestionsPrompt({
    pantry: [tomate],
    recentlyEaten: [],
    locale: 'es',
    ...input,
  })

describe('windowStart', () => {
  it('goes back the given number of days', () => {
    const now = new Date('2026-11-23T20:00:00.000Z')
    expect(windowStart(now, 14).toISOString()).toBe('2026-11-09T20:00:00.000Z')
  })

  it('defaults to the dinner window', () => {
    const now = new Date('2026-11-23T20:00:00.000Z')
    expect(windowStart(now)).toEqual(windowStart(now, DINNER_WINDOW_DAYS))
  })
})

describe('buildSuggestionsPrompt', () => {
  it('lists each pantry item with its amount', () => {
    expect(promptFor({pantry: [tomate]})).toContain('- Tomate (200 g)')
  })

  /** The columns allow a row with no amount, so the prompt has to say so
      rather than render "null null". */
  it('says the amount is unknown rather than inventing one', () => {
    const prompt = promptFor({pantry: [arroz]})
    expect(prompt).toContain('- Arroz (amount unknown)')
    expect(prompt).not.toContain('null')
  })

  it('names the recently eaten dishes it should avoid', () => {
    const prompt = promptFor({recentlyEaten: ['Lentejas', 'Pollo al horno']})
    expect(prompt).toContain('- Lentejas')
    expect(prompt).toContain('- Pollo al horno')
    expect(prompt).toContain(String(DINNER_WINDOW_DAYS))
  })

  /** An empty "do not suggest these" list reads as a constraint with nothing
      behind it, so the section is left out entirely. */
  it('leaves out the avoid-list when nothing was eaten', () => {
    expect(promptFor({recentlyEaten: []})).not.toContain('do not suggest')
  })

  /** Without this every dish came back wanting water and salt bought. */
  it('rules the staples out of the shopping list', () => {
    const prompt = promptFor({})
    expect(prompt).toContain('water, salt, pepper')
    expect(prompt).toContain('never list them')
  })

  it('asks for the output language the locale reads in', () => {
    expect(promptFor({locale: 'es'})).toContain('Spanish')
    expect(promptFor({locale: 'en'})).toContain('English')
  })

  /** The schema cannot carry the count, so losing it here loses it entirely. */
  it('asks for a specific number of dishes', () => {
    expect(promptFor({})).toContain(`exactly ${SUGGESTIONS_WANTED} dishes`)
    expect(promptFor({wanted: 3})).toContain('exactly 3 dishes')
  })
})

describe('capSuggestions', () => {
  const many = Array.from({length: 9}, (_, i) => i)

  it('keeps only as many as were asked for', () => {
    expect(capSuggestions(many, 3)).toEqual([0, 1, 2])
  })

  it('defaults to the number the prompt asks for', () => {
    expect(capSuggestions(many)).toHaveLength(SUGGESTIONS_WANTED)
  })

  it('leaves a short list alone', () => {
    expect(capSuggestions([0, 1], 5)).toEqual([0, 1])
  })
})
