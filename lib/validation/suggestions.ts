import {z} from 'zod'

/**
 * The trust boundary for a model's answer. Parsed, never asserted — a reply
 * that does not fit this shape is a failure to report, not something to cast
 * and render.
 *
 * No lengths or ranges anywhere below. Structured outputs drop those from the
 * schema before it is sent and check them in the client instead, so a `.max()`
 * would not constrain the model at all — it would only start failing the parse
 * the first day one extra item arrived. The prompt asks for the count and
 * `capSuggestions` holds it.
 */
export const suggestion = z.object({
  name: z.string().describe('The dish, as a cook would name it.'),
  reason: z
    .string()
    .describe('One short sentence on why this dish, for this pantry.'),
  uses: z
    .array(z.string())
    .describe('Pantry items it leans on, named exactly as the pantry does.'),
  missing: z
    .array(z.string())
    .describe('What has to be bought. Empty when nothing does.'),
  prepTimeMinutes: z.number().int().describe('Whole minutes of hands-on time.'),
})

export const suggestionList = z.object({suggestions: z.array(suggestion)})

export type Suggestion = z.infer<typeof suggestion>
export type SuggestionList = z.infer<typeof suggestionList>
