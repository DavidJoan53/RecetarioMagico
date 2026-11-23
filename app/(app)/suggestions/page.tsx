import Link from 'next/link'
import {redirect} from 'next/navigation'
import {getTranslations} from 'next-intl/server'
import {EmptyState} from '@/components/empty-state'
import {PageHeader} from '@/components/page-header'
import {pantryContents} from '@/db/pantry/queries'
import {getSession} from '@/lib/session'
import {SuggestionsPanel} from './_components/suggestions-panel'

export const dynamic = 'force-dynamic'

export default async function SuggestionsPage() {
  const session = await getSession()
  if (!session) redirect('/')

  const t = await getTranslations('suggestions')

  /* Asked here rather than inferred from an empty answer: "nothing in the
     house" and "nothing worth cooking" read the same in a result list, and
     only one of them has something to do about it. One row is enough. */
  const stocked = await pantryContents(1)

  return (
    <main className="flex flex-col gap-4">
      <PageHeader title={t('title')} />

      {stocked.length === 0 ? (
        <EmptyState
          title={t('emptyPantry')}
          hint={t('emptyPantryHint')}
          action={
            <Link
              href="/pantry/add"
              className="rounded-lg bg-primary-strong px-4 py-2 font-semibold text-sm text-white"
            >
              {t('goToPantry')}
            </Link>
          }
        />
      ) : (
        <SuggestionsPanel />
      )}
    </main>
  )
}
