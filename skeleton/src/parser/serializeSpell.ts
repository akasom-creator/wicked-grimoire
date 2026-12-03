import matter from 'gray-matter'
import type { Spell } from './types'

export function serializeSpell(spell: Spell): string {
  const { body, ...frontMatter } = spell
  // js-yaml (used by gray-matter) rejects undefined values, so strip them out
  // before serializing. Optional fields like `version` may be undefined.
  const cleanFrontMatter = Object.fromEntries(
    Object.entries(frontMatter).filter(([, v]) => v !== undefined),
  )
  // Pass an empty content string so values such as "toString" are not
  // interpreted by gray-matter as special string-like file inputs.
  const serializedFrontMatter = matter.stringify('', cleanFrontMatter).replace(/\n$/, '')
  return `${serializedFrontMatter}${body}`
}
