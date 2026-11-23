import Anthropic from '@anthropic-ai/sdk'
import {zodOutputFormat} from '@anthropic-ai/sdk/helpers/zod'
import {getLocale, getTranslations} from 'next-intl/server'
import {z} from 'zod'
import {recipeNamesEatenSince} from '@/db/dinners/queries'
import {pantryContents} from '@/db/pantry/queries'
import {defaultLocale, locales} from '@/i18n/request'
import {env} from '@/lib/env'
import {withAuth} from '@/lib/session'
import {
  buildSuggestionsPrompt,
  capSuggestions,
  PANTRY_LIMIT,
  windowStart,
} from '@/lib/suggestions'
import {suggestionList} from '@/lib/validation/suggestions'

/**
 * Haiku 4.5 for cost. Two of its quirks are met by omission: it rejects
 * `effort` with a 400, and its thinking config still wants the older
 * `budget_tokens`. This needs neither.
 */
const MODEL = 'claude-haiku-4-5'

/** Room for the answer; five dishes never come close. */
const MAX_TOKENS = 16_000

const anthropic = new Anthropic({apiKey: env.ANTHROPIC_API_KEY})

/** Falls back rather than throwing: a stray locale is not worth a 500. */
const localeOf = z.enum(locales).catch(defaultLocale)

const noStore = {'cache-control': 'no-store'}

/**
 * POST, not GET. It is a read of the pantry, but it spends money on every
 * call and must never be served from a cache or prefetched by a browser.
 */
export const POST = withAuth(async () => {
  const t = await getTranslations('suggestions')
  const locale = localeOf.parse(await getLocale())

  const [pantry, recentlyEaten] = await Promise.all([
    pantryContents(PANTRY_LIMIT),
    recipeNamesEatenSince(windowStart(new Date())),
  ])

  /* An empty pantry has one honest answer, and paying a model to reach it
     would be paying for the word "nothing". */
  if (pantry.length === 0) {
    return Response.json({suggestions: []}, {headers: noStore})
  }

  try {
    const message = await anthropic.messages.parse({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      output_config: {format: zodOutputFormat(suggestionList)},
      messages: [
        {
          role: 'user',
          content: buildSuggestionsPrompt({pantry, recentlyEaten, locale}),
        },
      ],
    })

    /* A refusal and a truncated answer both arrive as a 200. Checked before
       the output is read, because `max_tokens` cuts the JSON mid-string and
       what survives is half a dish. */
    if (message.stop_reason !== 'end_turn' || !message.parsed_output) {
      return Response.json(
        {error: t('failed')},
        {status: 502, headers: noStore},
      )
    }

    return Response.json(
      {suggestions: capSuggestions(message.parsed_output.suggestions)},
      {headers: noStore},
    )
  } catch {
    /* parse() throws when the answer does not fit the schema, and the SDK
       throws on a network or rate-limit failure. Neither is the caller's
       fault and neither has anything useful to say to a cook. */
    return Response.json({error: t('failed')}, {status: 502, headers: noStore})
  }
})
