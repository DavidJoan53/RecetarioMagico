import {z} from 'zod'

/**
 * The trust boundary for a model's answer. Parsed, never asserted — a reply
 * that does not fit this shape is a failure to report, not something to cast
 * and render.
 *
 * Structured outputs do not send lengths or ranges as constraints — they are
 * rewritten into the field's description and re-checked here once the answer
 * arrives. So a bound still reaches the model, as prose, and is still
 * enforced; what it cannot do is make the model obey.
 *
 * That is why `prepTimeMinutes` carries one and `suggestions` does not. A
 * range the model reads and usually respects is worth having, and a wild
 * value is worth rejecting. An array length is neither: a sixth dish is a
 * perfectly good answer to throw away, so the count is asked for in the
 * prompt and trimmed by `capSuggestions` rather than failing the parse.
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
  /* Bounded so the description the model reads says "1 to 600" rather than
     the full safe-integer range, which invited a negative prep time. */
  prepTimeMinutes: z
    .number()
    .int()
    .min(1)
    .max(600)
    .describe('Whole minutes of hands-on time.'),
})

export const suggestionList = z.object({suggestions: z.array(suggestion)})

export type Suggestion = z.infer<typeof suggestion>
export type SuggestionList = z.infer<typeof suggestionList>
