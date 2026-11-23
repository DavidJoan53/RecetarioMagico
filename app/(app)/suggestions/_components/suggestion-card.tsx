import {useTranslations} from 'next-intl'
import {useId} from 'react'
import type {Suggestion} from '@/lib/validation/suggestions'

/**
 * One dish. Named by its own heading rather than by position, so a screen
 * reader moving between cards hears the dish and not "artículo 3".
 */
export function SuggestionCard({suggestion}: {suggestion: Suggestion}) {
  const t = useTranslations('suggestions')
  const headingId = useId()

  return (
    <li>
      <article
        aria-labelledby={headingId}
        className="flex flex-col gap-1 rounded-lg border border-light p-4"
      >
        <div className="flex items-baseline justify-between gap-2">
          <h2 id={headingId} className="font-semibold text-base">
            {suggestion.name}
          </h2>
          <p className="shrink-0 text-secondary-foreground text-sm">
            {t('prepTime', {minutes: suggestion.prepTimeMinutes})}
          </p>
        </div>

        <p className="text-sm">{suggestion.reason}</p>

        {suggestion.uses.length > 0 && (
          <p className="text-secondary-foreground text-sm">
            <span className="font-semibold">{t('uses')}:</span>{' '}
            {suggestion.uses.join(' · ')}
          </p>
        )}

        {suggestion.missing.length > 0 && (
          <p className="text-secondary-foreground text-sm">
            <span className="font-semibold">{t('missing')}:</span>{' '}
            {suggestion.missing.join(' · ')}
          </p>
        )}
      </article>
    </li>
  )
}
