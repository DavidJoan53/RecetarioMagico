import {neon} from '@neondatabase/serverless'
import {inArray} from 'drizzle-orm'
import {drizzle} from 'drizzle-orm/neon-http'
import {
  dinnerRecipes,
  dinners,
  ingredients,
  labelGroups,
  labels,
  pantry,
  recipeIngredients,
  recipes,
  type Unit,
} from '@/db/schema'

/**
 * Built here rather than imported from @/db, which pulls in lib/env and its
 * `server-only` guard — that throws outside a server component.
 */
const db = drizzle(neon(process.env.DATABASE_URL as string))

/** Tests run in parallel against one branch, so names cannot collide. */
export function uniqueName(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

/**
 * Neon is reached over HTTP and occasionally refuses a connection — scaling
 * from zero, mostly. Retried only here, in the fixtures: a flaky setup or
 * teardown should not read as a failure of the app, and the app's own calls
 * are left alone so that a real problem there still fails.
 */
async function resilient<T>(run: () => Promise<T>): Promise<T> {
  let last: unknown
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await run()
    } catch (error) {
      last = error
      await new Promise(r => setTimeout(r, 250 * 2 ** attempt))
    }
  }
  throw last
}

export async function addIngredient(name: string): Promise<string> {
  const [row] = await resilient(() =>
    db.insert(ingredients).values({name}).returning({id: ingredients.id}),
  )
  if (!row) throw new Error(`could not add ${name}`)
  return row.id
}

export async function addRecipe(name: string): Promise<string> {
  const [row] = await resilient(() =>
    db.insert(recipes).values({name}).returning({id: recipes.id}),
  )
  if (!row) throw new Error(`could not add ${name}`)
  return row.id
}

/**
 * A group with one label in it — the recipe form only lists groups that have
 * labels, so the two always arrive together.
 */
export async function addLabel(
  groupName: string,
  labelName: string,
): Promise<{groupId: string; labelId: string}> {
  const [group] = await resilient(() =>
    db
      .insert(labelGroups)
      .values({name: groupName})
      .returning({id: labelGroups.id}),
  )
  if (!group) throw new Error(`could not add ${groupName}`)

  const [label] = await resilient(() =>
    db
      .insert(labels)
      .values({name: labelName, color: '#118ab2', labelGroupId: group.id})
      .returning({id: labels.id}),
  )
  if (!label) throw new Error(`could not add ${labelName}`)
  return {groupId: group.id, labelId: label.id}
}

/**
 * Puts an ingredient on the shelf. No cleanup of its own: pantry rows are
 * ON DELETE CASCADE from the ingredient, so removing the name takes them.
 */
export async function addToPantry(
  ingredientId: string,
  amount?: {quantity: number; unit: Unit},
): Promise<void> {
  await resilient(() => db.insert(pantry).values({ingredientId, ...amount}))
}

/**
 * A dinner that ate `recipeId`, for the "what have I had lately" read. The
 * note is what `removeAll` deletes it by, so give it a unique one.
 */
export async function logDinner(
  recipeId: string,
  notes: string,
  eatenAt: Date = new Date(),
): Promise<string> {
  const [dinner] = await resilient(() =>
    db.insert(dinners).values({notes, eatenAt}).returning({id: dinners.id}),
  )
  if (!dinner) throw new Error(`could not log ${notes}`)

  await resilient(() =>
    db.insert(dinnerRecipes).values({dinnerId: dinner.id, recipeId}),
  )
  return dinner.id
}

/** Puts an ingredient behind the ON DELETE RESTRICT the UI has to report. */
export async function useInNewRecipe(
  ingredientId: string,
  recipeName: string,
): Promise<string> {
  const [recipe] = await resilient(() =>
    db.insert(recipes).values({name: recipeName}).returning({id: recipes.id}),
  )
  if (!recipe) throw new Error(`could not add ${recipeName}`)

  await resilient(() =>
    db.insert(recipeIngredients).values({
      recipeId: recipe.id,
      ingredientId,
      unit: 'g',
      quantity: 100,
    }),
  )
  return recipe.id
}

/** Recipes first: recipe_ingredients is what holds the ingredient down. */
export async function removeAll(created: {
  recipeIds: string[]
  ingredientNames: string[]
  /**
   * Created through the UI, so there is no id to keep — the name is what the
   * test knows, and it is unique per test. recipe_ingredients is ON DELETE
   * CASCADE, so the amounts go with the row.
   */
  recipeNames?: string[]
  /**
   * Logged through the UI, so there is no id to keep — the note is what the
   * test knows, and it is unique per test. dinner_recipes is ON DELETE
   * CASCADE, so the pairings go with the row.
   */
  dinnerNotes?: string[]
  /** The labels go with the group: labels.label_group_id cascades. */
  labelGroupIds?: string[]
}): Promise<void> {
  /* Before the recipes. Deleting a recipe cascades the pairing away but
     leaves the dinner behind, recording nothing and visible to whoever
     opens the app next. */
  if (created.dinnerNotes?.length) {
    await resilient(() =>
      db
        .delete(dinners)
        .where(inArray(dinners.notes, created.dinnerNotes ?? [])),
    )
  }
  if (created.recipeIds.length > 0) {
    await resilient(() =>
      db.delete(recipes).where(inArray(recipes.id, created.recipeIds)),
    )
  }
  if (created.recipeNames?.length) {
    await resilient(() =>
      db
        .delete(recipes)
        .where(inArray(recipes.name, created.recipeNames ?? [])),
    )
  }
  if (created.labelGroupIds?.length) {
    await resilient(() =>
      db
        .delete(labelGroups)
        .where(inArray(labelGroups.id, created.labelGroupIds ?? [])),
    )
  }
  if (created.ingredientNames.length > 0) {
    /* One statement, not one per name — every round trip is a chance to fail. */
    await resilient(() =>
      db
        .delete(ingredients)
        .where(inArray(ingredients.name, created.ingredientNames)),
    )
  }
}
