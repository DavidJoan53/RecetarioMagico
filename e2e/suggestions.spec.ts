import {test as anon, expect as baseExpect} from '@playwright/test'
import es from '@/messages/es.json'
import {
  addIngredient,
  addRecipe,
  addToPantry,
  logDinner,
  removeAll,
  uniqueName,
} from './db'
import {expect, test} from './signed-in'

/**
 * Against the local stand-in for Anthropic — see e2e/anthropic-stub.mjs. It
 * answers out of the prompt it was sent, so what these assert is that the
 * pantry and the recent dinners actually reached it.
 */

/**
 * Two gates, and this one is the outer: proxy.ts redirects before the handler
 * runs, so `withAuth` never answers its 401 here. What matters either way is
 * that nothing is generated — left to follow the redirect, the POST lands on
 * a page and reports 405, which looks like a routing bug rather than a
 * session being refused.
 */
anon('nothing is generated without a session', async ({request}) => {
  const response = await request.post('/api/suggestions', {maxRedirects: 0})

  baseExpect(response.status()).toBe(307)
  /* Relative, as the proxy writes it — not an absolute URL to parse. */
  baseExpect(response.headers().location).toBe('/')
})

test('suggestions are built from the pantry and what was eaten', async ({
  page,
}) => {
  const ingredientName = uniqueName('e2esug')
  const recipeName = uniqueName('e2esugreceta')
  const notes = uniqueName('e2esugcena')

  const ingredientId = await addIngredient(ingredientName)
  await addToPantry(ingredientId, {quantity: 200, unit: 'g'})
  const recipeId = await addRecipe(recipeName)
  await logDinner(recipeId, notes)

  try {
    const response = await page.request.post('/api/suggestions')
    expect(response.status()).toBe(200)

    const {suggestions} = await response.json()
    expect(suggestions.length).toBeGreaterThan(0)

    /* Not the dish name: the stub names it after the first item
       alphabetically, which other rows on the branch can win. */
    expect(suggestions[0].uses).toContain(ingredientName)

    /* Proves the second query ran — the dinner reached the avoid-list. */
    expect(suggestions[0].reason).toContain(recipeName)
  } finally {
    await removeAll({
      recipeIds: [recipeId],
      ingredientNames: [ingredientName],
      dinnerNotes: [notes],
    })
  }
})

test('the page asks for suggestions and shows them', async ({page}) => {
  const ingredientName = uniqueName('e2esugui')
  const ingredientId = await addIngredient(ingredientName)
  await addToPantry(ingredientId, {quantity: 2, unit: 'unidad'})

  try {
    await page.goto('/suggestions')
    await page.getByRole('button', {name: es.suggestions.ask}).click()

    /* By role and name, so the list keeps its accessible name or this fails. */
    const list = page.getByRole('list', {name: es.suggestions.list})
    await expect(list).toBeVisible()
    await expect(list.getByRole('heading')).not.toHaveCount(0)

    /* `.first()`: the stub names the dish after the pantry item and lists it
       again under "Usa", so the name is on the card twice. */
    await expect(list.getByText(ingredientName).first()).toBeVisible()
  } finally {
    await removeAll({recipeIds: [], ingredientNames: [ingredientName]})
  }
})

/** Every field is parsed, so a shape change fails here rather than on screen. */
test('each suggestion arrives fully formed', async ({page}) => {
  const ingredientName = uniqueName('e2esugshape')
  const ingredientId = await addIngredient(ingredientName)
  await addToPantry(ingredientId, {quantity: 1, unit: 'unidad'})

  try {
    const response = await page.request.post('/api/suggestions')
    const {suggestions} = await response.json()

    for (const suggestion of suggestions) {
      expect(typeof suggestion.name).toBe('string')
      expect(typeof suggestion.reason).toBe('string')
      expect(Array.isArray(suggestion.uses)).toBe(true)
      expect(Array.isArray(suggestion.missing)).toBe(true)
      expect(Number.isInteger(suggestion.prepTimeMinutes)).toBe(true)
    }
  } finally {
    await removeAll({recipeIds: [], ingredientNames: [ingredientName]})
  }
})
