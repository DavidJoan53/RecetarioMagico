import {describe, expect, it} from 'vitest'
import {
  type ChatCursor,
  contextLoad,
  decodeChatCursor,
  encodeChatCursor,
  TITLE_LIMIT,
  titleFrom,
} from '../chats'

describe('titleFrom', () => {
  it('keeps a short opening message whole', () => {
    expect(titleFrom('¿Qué cocino hoy?')).toBe('¿Qué cocino hoy?')
  })

  it('collapses the whitespace a paste brings with it', () => {
    expect(titleFrom('  ¿Qué   cocino\n  hoy?  ')).toBe('¿Qué cocino hoy?')
  })

  /** A title that breaks mid-word reads as broken rather than trimmed. */
  it('breaks on a word when one is near the end', () => {
    const title = titleFrom(
      'Con lo que tenemos en la despensa, qué receta guardada podemos hacer',
    )
    expect(title.length).toBeLessThanOrEqual(TITLE_LIMIT + 1)
    expect(title.endsWith('…')).toBe(true)
    expect(title).not.toMatch(/\s…$/)
  })

  /** One very long word has no space to break on; it still has to end. */
  it('cuts mid-word rather than returning the whole thing', () => {
    const title = titleFrom('a'.repeat(200))
    expect(title).toHaveLength(TITLE_LIMIT + 1)
    expect(title.endsWith('…')).toBe(true)
  })
})

describe('contextLoad', () => {
  const cap = 20

  it('is light while the whole chat still fits', () => {
    expect(contextLoad(0, cap)).toBe('light')
    expect(contextLoad(9, cap)).toBe('light')
  })

  it('warns as the chat approaches the cap', () => {
    expect(contextLoad(10, cap)).toBe('nearing')
    expect(contextLoad(19, cap)).toBe('nearing')
  })

  /** At the cap the oldest messages stop being sent — the point of the whole
      indicator, so the boundary is exact rather than approximate. */
  it('turns over exactly at the cap, not after it', () => {
    expect(contextLoad(20, cap)).toBe('over')
    expect(contextLoad(200, cap)).toBe('over')
  })

  it('tracks the cap rather than hardcoded numbers', () => {
    expect(contextLoad(5, 10)).toBe('nearing')
    expect(contextLoad(5, 40)).toBe('light')
  })
})

describe('chat cursors', () => {
  const row: ChatCursor = {
    lastMessageAt: new Date('2026-11-23T20:00:00.000Z'),
    id: '0193f0a0-0000-7000-8000-000000000001',
  }

  it('round-trips a row', () => {
    const decoded = decodeChatCursor(encodeChatCursor(row))
    expect(decoded).toEqual(row)
  })

  it('refuses anything malformed rather than guessing', () => {
    expect(decodeChatCursor('')).toBeNull()
    expect(decodeChatCursor('2026-11-23T20:00:00.000Z')).toBeNull()
    expect(decodeChatCursor('not-a-date|' + row.id)).toBeNull()
    expect(
      decodeChatCursor(`${row.lastMessageAt.toISOString()}|nope`),
    ).toBeNull()
    expect(decodeChatCursor(`${encodeChatCursor(row)}|extra`)).toBeNull()
  })
})
