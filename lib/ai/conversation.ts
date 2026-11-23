import type {MessageRole} from '@/db/schema'

export type StoredMessage = {role: MessageRole; content: string}

/**
 * The slice of a chat that is actually sent.
 *
 * Nothing is kept on Anthropic's side between requests, so continuing a
 * conversation means re-sending it. Only the newest `cap` messages go; the
 * rest stay in Postgres and stop reaching Claude, which is what the counter
 * on screen is warning about.
 *
 * Cutting to the newest N lands on an assistant turn about half the time,
 * and the API rejects a conversation that opens on one. So the window is
 * taken first and then walked forward to the first user message — dropping
 * an orphaned reply rather than sending a request that cannot succeed.
 */
export function sendableWindow(
  messages: readonly StoredMessage[],
  cap: number,
): StoredMessage[] {
  const window = cap > 0 ? messages.slice(-cap) : []
  const start = window.findIndex(message => message.role === 'user')
  return start === -1 ? [] : window.slice(start)
}
