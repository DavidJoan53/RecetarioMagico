import {QueryClient, QueryClientProvider} from '@tanstack/react-query'
import {render, screen, waitFor} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {NextIntlClientProvider} from 'next-intl'
import {afterEach, describe, expect, it, vi} from 'vitest'
import type {Suggestion} from '@/lib/validation/suggestions'
import messages from '@/messages/es.json'
import {SuggestionsPanel} from '../suggestions-panel'

/**
 * What axe cannot see. The markup is valid under every assertion below —
 * what is being checked is how the page behaves over time: what a screen
 * reader is read when the answer lands, and where focus is while it waits.
 */

const m = messages.suggestions

const dish = (name: string): Suggestion => ({
  name,
  reason: `Rápido y con lo que hay: ${name}`,
  uses: ['Arroz'],
  missing: [],
  prepTimeMinutes: 20,
})

function respondWith(suggestions: Suggestion[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ok: true, json: async () => ({suggestions})})),
  )
}

function setup() {
  const client = new QueryClient({defaultOptions: {mutations: {retry: false}}})
  render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <QueryClientProvider client={client}>
        <SuggestionsPanel />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  )
}

const askButton = () => screen.getByRole('button', {name: m.ask})

afterEach(() => vi.unstubAllGlobals())

describe('SuggestionsPanel', () => {
  it('gives every dish a heading that names it', async () => {
    respondWith([dish('Arroz con tomate'), dish('Sopa de ajo')])
    setup()
    await userEvent.click(askButton())

    expect(
      await screen.findByRole('heading', {name: 'Arroz con tomate'}),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {name: 'Sopa de ajo'}),
    ).toBeInTheDocument()
  })

  /**
   * The point of the live region. Put the dishes in it and a screen reader
   * reads the whole list aloud the moment it lands, over whatever the user
   * was doing — the cards are for navigating to, not for announcing.
   */
  it('announces how many arrived, not what they are', async () => {
    respondWith([dish('Arroz con tomate'), dish('Sopa de ajo')])
    setup()
    await userEvent.click(askButton())

    const status = screen.getByRole('status')
    await waitFor(() => expect(status).toHaveTextContent('2'))
    expect(status).not.toHaveTextContent('Arroz con tomate')
  })

  it('keeps the button focusable while it waits', async () => {
    let release = () => {}
    const pending = new Promise<void>(resolve => {
      release = resolve
    })
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        await pending
        return {ok: true, json: async () => ({suggestions: []})}
      }),
    )
    setup()

    const button = askButton()
    await userEvent.click(button)
    await waitFor(() => expect(button).toHaveAttribute('aria-disabled', 'true'))

    /* `disabled` would drop it out of the tab order, and focus would fall
       to the body for as long as the request took. */
    expect(button).not.toBeDisabled()
    expect(button).toHaveFocus()

    release()
  })

  it('announces a failure rather than going quiet', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ok: false})),
    )
    setup()
    await userEvent.click(askButton())

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(m.failed),
    )
  })

  it('says when there was nothing to suggest', async () => {
    respondWith([])
    setup()
    await userEvent.click(askButton())

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(m.none),
    )
    expect(screen.getByText(m.noneHint)).toBeInTheDocument()
  })
})
