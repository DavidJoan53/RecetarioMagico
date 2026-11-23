import {describe, expect, it} from 'vitest'
import {type StoredMessage, sendableWindow} from '../ai/conversation'

const user = (content: string): StoredMessage => ({role: 'user', content})
const claude = (content: string): StoredMessage => ({
  role: 'assistant',
  content,
})

/** A chat as it is stored: alternating, oldest first. */
const chat = (turns: number): StoredMessage[] =>
  Array.from({length: turns}, (_, i) => [user(`p${i}`), claude(`r${i}`)]).flat()

describe('sendableWindow', () => {
  it('sends the whole chat while it fits', () => {
    const stored = chat(2)
    expect(sendableWindow(stored, 20)).toEqual(stored)
  })

  it('keeps the newest messages, not the oldest', () => {
    const sent = sendableWindow(chat(5), 4)
    expect(sent.at(-1)?.content).toBe('r4')
    expect(sent).toHaveLength(4)
  })

  /**
   * The reason this function exists. Cutting to the newest N lands on an
   * assistant turn whenever N is odd, and the API rejects a conversation
   * that opens on one — a 400 on every send, once a chat got long enough.
   */
  it('never opens on an assistant turn', () => {
    for (let cap = 1; cap <= 8; cap++) {
      const sent = sendableWindow(chat(5), cap)
      if (sent.length > 0) {
        expect(sent[0]?.role, `cap ${cap}`).toBe('user')
      }
    }
  })

  it('drops the orphaned reply rather than the question after it', () => {
    const stored = [user('a'), claude('b'), user('c'), claude('d')]
    expect(sendableWindow(stored, 3)).toEqual([user('c'), claude('d')])
  })

  /** A window holding nothing but a reply has no sendable request in it. */
  it('sends nothing when the window has no user turn', () => {
    expect(sendableWindow([user('a'), claude('b')], 1)).toEqual([])
  })

  it('sends nothing for an empty chat or a cap of zero', () => {
    expect(sendableWindow([], 20)).toEqual([])
    expect(sendableWindow(chat(3), 0)).toEqual([])
  })
})
