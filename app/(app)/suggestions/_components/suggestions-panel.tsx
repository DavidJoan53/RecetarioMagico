'use client'

import {useMutation} from '@tanstack/react-query'
import {useTranslations} from 'next-intl'
import {EmptyState} from '@/components/empty-state'
import type {Suggestion} from '@/lib/validation/suggestions'
import {SuggestionCard} from './suggestion-card'

async function ask(): Promise<Suggestion[]> {
  const response = await fetch('/api/suggestions', {method: 'POST'})
  if (!response.ok) throw new Error('suggestions failed')
  const {suggestions} = (await response.json()) as {suggestions: Suggestion[]}
  return suggestions
}

export function SuggestionsPanel() {
  const t = useTranslations('suggestions')
  const {mutate, data, isPending, isError} = useMutation({mutationFn: ask})

  const status = isPending
    ? t('asking')
    : isError
      ? t('failed')
      : data
        ? data.length > 0
          ? t('ready', {count: data.length})
          : t('none')
        : ''

  return (
    <div className="flex flex-col gap-4">
      <p className="text-secondary-foreground text-sm">{t('intro')}</p>

      {/* aria-disabled rather than disabled: a disabled button drops out of
          the tab order, so pressing this would throw focus to the body for
          as long as the request took. This keeps the place and ignores the
          second press. */}
      <button
        type="button"
        aria-disabled={isPending}
        onClick={() => {
          if (!isPending) mutate()
        }}
        className="self-start rounded-lg bg-primary-strong px-4 py-2 font-semibold text-sm text-white aria-disabled:opacity-60"
      >
        {t('ask')}
      </button>

      {/* One announcement per request. The cards are read by navigating to
          them, which is how a screen reader reads a list of anything — a
          live region holding the list itself would re-read all of it. */}
      <p role="status" className="sr-only">
        {status}
      </p>

      {isError && <p className="text-primary-strong text-sm">{t('failed')}</p>}

      {data && data.length > 0 && (
        <ul
          aria-label={t('list')}
          aria-busy={isPending}
          className="flex flex-col gap-2"
        >
          {data.map(suggestion => (
            <SuggestionCard key={suggestion.name} suggestion={suggestion} />
          ))}
        </ul>
      )}

      {data && data.length === 0 && (
        <EmptyState title={t('none')} hint={t('noneHint')} />
      )}
    </div>
  )
}
