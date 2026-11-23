import type {Unit} from '@/db/schema'
import type {Locale} from '@/i18n/request'

/** An amount is both halves or neither — the columns allow neither. */
export type PantryLine = {
  name: string
  quantity: number | null
  unit: Unit | null
}

export const SUGGESTIONS_WANTED = 5

/** Long enough to catch a weekly habit, short enough to still be "lately". */
export const DINNER_WINDOW_DAYS = 14

/** A whole shelf, without spending the context window on one. */
export const PANTRY_LIMIT = 100

const DAY_MS = 24 * 60 * 60 * 1000

export function windowStart(
  now: Date,
  days: number = DINNER_WINDOW_DAYS,
): Date {
  return new Date(now.getTime() - days * DAY_MS)
}

/** Prompt text, so English — the reader is the model, not the cook. */
function describeAmount(line: PantryLine): string {
  return line.quantity !== null && line.unit !== null
    ? `${line.quantity} ${line.unit}`
    : 'amount unknown'
}

function bullets(lines: string[]): string {
  return lines.map(line => `- ${line}`).join('\n')
}

const LANGUAGE: Record<Locale, string> = {es: 'Spanish', en: 'English'}

/**
 * Nobody shops for these. Left unsaid, every dish came back needing water
 * and salt bought, which is a shopping list nobody would write.
 */
const STAPLES = ['water', 'salt', 'pepper'] as const

export type SuggestionsPromptInput = {
  pantry: readonly PantryLine[]
  /** Names already eaten in the window, so the model can avoid repeating. */
  recentlyEaten: readonly string[]
  locale: Locale
  wanted?: number
}

/**
 * The count is asked for here rather than constrained by the schema: a JSON
 * Schema array length is dropped before the request is sent — see
 * `capSuggestions`.
 */
export function buildSuggestionsPrompt({
  pantry,
  recentlyEaten,
  locale,
  wanted = SUGGESTIONS_WANTED,
}: SuggestionsPromptInput): string {
  const sections = [
    'You plan dinners for one household.',
    `In the pantry right now:\n${bullets(
      pantry.map(line => `${line.name} (${describeAmount(line)})`),
    )}`,
  ]

  if (recentlyEaten.length > 0) {
    sections.push(
      `Eaten in the last ${DINNER_WINDOW_DAYS} days — do not suggest these ` +
        `again, and vary the style away from them:\n${bullets([
          ...recentlyEaten,
        ])}`,
    )
  }

  sections.push(
    `Suggest exactly ${wanted} dishes, ordered by how little is missing. ` +
      'Lean on what is in the pantry; a dish may need up to three things ' +
      'that are not, listed as missing. Never list a pantry item as missing. ' +
      `Missing means something to buy, so assume ${STAPLES.join(', ')} are ` +
      'already in the kitchen and never list them. ' +
      `Write every name and reason in ${LANGUAGE[locale]}, in one short ` +
      'sentence each, as a cook would say it.',
  )

  return sections.join('\n\n')
}

/**
 * Structured outputs drop array-length constraints from the schema before
 * sending it, so `.max()` would not reach the model — it would only start
 * failing the parse the day one extra arrived. The count is asked for in the
 * prompt and held to here.
 */
export function capSuggestions<T>(
  list: readonly T[],
  wanted: number = SUGGESTIONS_WANTED,
): T[] {
  return list.slice(0, wanted)
}
