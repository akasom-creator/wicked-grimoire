import matter from 'gray-matter'
import { SpellSchema } from './SpellSchema'
import type { Spell, SpellError } from './types'

export function parseSpell(input: string): Spell | SpellError {
  try {
    const parsed = matter(input)

    const frontMatterMatch = input.match(
      /^---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/,
    )
    if (!frontMatterMatch) {
      return {
        kind: 'SpellError',
        message: 'No YAML front-matter block found',
      }
    }

    if (!parsed.data || Object.keys(parsed.data).length === 0) {
      return {
        kind: 'SpellError',
        message: 'No YAML front-matter fields found',
      }
    }

    const result = SpellSchema.safeParse(parsed.data)

    if (!result.success) {
      const issue = result.error.issues[0]
      const field = issue?.path.reduce<string>(
        (value, part) => typeof part === 'number' ? `${value}[${part}]` : value ? `${value}.${part}` : part,
        '',
      ) || 'front matter'
      const message = issue?.code === 'invalid_type'
        ? `expected ${issue.expected}`
        : issue?.message || 'is invalid'
      return {
        kind: 'SpellError',
        message: `Invalid spell: "${field}" ${message}.`,
      }
    }

    return {
      ...result.data,
      body: input.slice(frontMatterMatch[0].length),
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return {
      kind: 'SpellError',
      message: `Unexpected parser error: ${message}`,
    }
  }
}
