import {createServer} from 'node:http'

/**
 * Stands in for api.anthropic.com while the suite runs, so the whole server
 * path — the pantry read, the prompt, the schema parse — executes for real
 * without a paid, non-deterministic call in the middle of it.
 *
 * Stubbing in the browser instead was the other option and proves much less:
 * the request would never reach Next, so the route handler, both queries and
 * the Zod parse would all be skipped and the spec would assert that a client
 * component can render a JSON literal.
 *
 * The reply is built from the prompt it was sent, so a test can seed a row
 * and then recognise it on screen. A fixed reply would pass just as happily
 * with the queries returning nothing.
 */
const PORT = Number(process.env.ANTHROPIC_STUB_PORT ?? 3101)

/** Pantry lines read "- Name (200 g)"; the avoid-list has no parenthesis. */
const PANTRY_LINE = /^- (.+?) \(/gm
const AVOID_LINE = /^- (?!.*\()(.+)$/gm

function section(prompt, pattern) {
  return [...prompt.matchAll(pattern)].map(match => match[1].trim())
}

function reply(prompt) {
  const pantry = section(prompt, PANTRY_LINE)
  const avoided = section(prompt, AVOID_LINE)

  return {
    suggestions: [
      {
        name: `Plato con ${pantry[0] ?? 'nada'}`,
        reason:
          avoided.length > 0
            ? `Evita: ${avoided.join(', ')}`
            : 'Nada que evitar.',
        uses: pantry,
        missing: [],
        prepTimeMinutes: 20,
      },
    ],
  }
}

function readBody(request) {
  return new Promise(resolve => {
    let body = ''
    request.on('data', chunk => {
      body += chunk
    })
    request.on('end', () => resolve(body))
  })
}

const server = createServer(async (request, response) => {
  if (request.method !== 'POST' || !request.url?.startsWith('/v1/messages')) {
    /* Playwright polls the root to know the server is up. */
    response.writeHead(200, {'content-type': 'text/plain'})
    response.end('ok')
    return
  }

  const body = JSON.parse(await readBody(request))
  const prompt = body.messages?.[0]?.content ?? ''

  response.writeHead(200, {'content-type': 'application/json'})
  response.end(
    JSON.stringify({
      id: 'msg_stub',
      type: 'message',
      role: 'assistant',
      model: body.model,
      content: [{type: 'text', text: JSON.stringify(reply(prompt))}],
      stop_reason: 'end_turn',
      stop_sequence: null,
      usage: {input_tokens: 0, output_tokens: 0},
    }),
  )
})

server.listen(PORT)
