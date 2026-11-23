/** As much of the opening message as names a chat without wrapping a row. */
export const TITLE_LIMIT = 60

/**
 * A chat is named after whatever started it. Trimmed on a word where one is
 * near the end, so a title breaks at "receta…" rather than "rec…".
 */
export function titleFrom(message: string): string {
  const clean = message.trim().replace(/\s+/g, ' ')
  if (clean.length <= TITLE_LIMIT) return clean

  const cut = clean.slice(0, TITLE_LIMIT)
  const lastSpace = cut.lastIndexOf(' ')
  return `${(lastSpace > TITLE_LIMIT - 15 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`
}

/**
 * How much of the conversation still reaches Claude.
 *
 * `over` is not "expensive" — it is the point where the oldest messages stop
 * being sent at all, so the cost stops growing and the forgetting starts.
 * That is the thing worth telling someone, and it is why the thresholds come
 * from the cap rather than from round numbers.
 */
export type ContextLoad = 'light' | 'nearing' | 'over'

export function contextLoad(messageCount: number, cap: number): ContextLoad {
  if (messageCount >= cap) return 'over'
  if (messageCount >= cap / 2) return 'nearing'
  return 'light'
}

export type ChatCursor = {lastMessageAt: Date; id: string}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

/**
 * Two parts, because lastMessageAt is not unique: two chats answered in the
 * same millisecond would otherwise take turns being the last row read, and
 * the page after them would repeat one and skip the other.
 */
export function encodeChatCursor(row: ChatCursor): string {
  return `${row.lastMessageAt.toISOString()}|${row.id}`
}

/** null for anything malformed — the caller answers 400 rather than guessing. */
export function decodeChatCursor(cursor: string): ChatCursor | null {
  const [at, id, ...rest] = cursor.split('|')
  if (!at || !id || rest.length > 0 || !UUID.test(id)) return null
  const lastMessageAt = new Date(at)
  return Number.isNaN(lastMessageAt.getTime()) ? null : {lastMessageAt, id}
}
