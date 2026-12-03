import { describe, it, expect } from 'vitest'
import * as fc from 'fast-check'
import { parseSpell } from '../parseSpell'
import { serializeSpell } from '../serializeSpell'
import type { Spell, SpellError } from '../types'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Narrow-printable ASCII strings that are safe inside YAML values. */
const safeString = fc
  .string({ minLength: 1, maxLength: 60 })
  .filter(
    (s) =>
      !s.includes('---') &&
      !s.includes(':') &&
      !s.includes('#') &&
      !s.includes('\n') &&
      !s.includes('\r') &&
      !s.includes('"') &&
      !s.includes("'") &&
      s.trim().length > 0,
  )

/** Arbitrary for a full valid Spell object. */
const validSpellArbitrary: fc.Arbitrary<Spell> = fc.record({
  name: safeString,
  persona: safeString,
  // languages must be non-empty
  languages: fc.array(safeString, { minLength: 1, maxLength: 5 }),
  tone: safeString,
  tools: fc.array(safeString, { minLength: 0, maxLength: 5 }),
  starter_questions: fc.array(safeString, { minLength: 0, maxLength: 5 }),
  // version is optional — include it in ~half of generated spells
  version: fc.option(safeString, { nil: undefined }),
  // demoReplies present (may be empty) or absent (defaults to [])
  demoReplies: fc.array(safeString, { minLength: 0, maxLength: 5 }),
  body: fc.string({ minLength: 0, maxLength: 200 }).filter((s) => !s.includes('---')),
})

// ---------------------------------------------------------------------------
// Property 1: Valid spell round-trip fidelity
// ---------------------------------------------------------------------------
// Feature: wicked-grimoire, Property 1: Valid spell round-trip fidelity

describe('parseSpell property tests', () => {
  it('Property 1 — parseSpell(serializeSpell(spell)) deeply equals original spell', () => {
    // Validates: Requirements 3.1
    fc.assert(
      fc.property(validSpellArbitrary, (spell) => {
        const serialized = serializeSpell(spell)
        const result = parseSpell(serialized)

        // Must not be a SpellError
        expect('kind' in result).toBe(false)

        const roundTripped = result as Spell

        expect(roundTripped.name).toEqual(spell.name)
        expect(roundTripped.persona).toEqual(spell.persona)
        expect(roundTripped.languages).toEqual(spell.languages)
        expect(roundTripped.tone).toEqual(spell.tone)
        expect(roundTripped.tools).toEqual(spell.tools)
        expect(roundTripped.starter_questions).toEqual(spell.starter_questions)
        expect(roundTripped.demoReplies).toEqual(spell.demoReplies)
        expect(roundTripped.body).toEqual(spell.body)
        // version: undefined should round-trip as undefined
        expect(roundTripped.version).toEqual(spell.version)
      }),
      { numRuns: 100 },
    )
  })

  // ---------------------------------------------------------------------------
  // Property 2: Double round-trip stability
  // ---------------------------------------------------------------------------
  // Feature: wicked-grimoire, Property 2: Double round-trip stability

  it('Property 2 — repeated parse/serialize cycles are stable', () => {
    // Validates: Requirements 3.3
    fc.assert(
      fc.property(validSpellArbitrary, (spell) => {
        const once = parseSpell(serializeSpell(spell))
        expect('kind' in once).toBe(false)

        const twice = parseSpell(serializeSpell(once as Spell))
        expect('kind' in twice).toBe(false)
        expect(twice).toEqual(once)
      }),
      { numRuns: 100 },
    )
  })

  // ---------------------------------------------------------------------------
  // Property 3: Missing required field always errors
  // ---------------------------------------------------------------------------
  // Feature: wicked-grimoire, Property 3: Missing required field always errors

  it('Property 3 — removing any required field produces a SpellError with a non-empty message', () => {
    // Validates: Requirements 3.2
    const requiredKeys = [
      'name',
      'persona',
      'languages',
      'tone',
      'tools',
      'starter_questions',
    ] as const

    const arbitraryWithMissingField = fc
      .tuple(
        validSpellArbitrary,
        fc.constantFrom(...requiredKeys),
      )
      .map(([spell, keyToRemove]) => {
        // Rebuild front-matter manually, omitting the chosen required key,
        // so the resulting YAML is syntactically valid but structurally incomplete.
        const { body, ...frontMatter } = spell
        const corrupted = { ...frontMatter, [keyToRemove]: undefined }
        // Build a minimal YAML string without the field.
        // We rely on matter.stringify accepting the partial object.
        const yaml = Object.entries(corrupted)
          .filter(([, v]) => v !== undefined)
          .map(([k, v]) => {
            if (Array.isArray(v)) {
              if (v.length === 0) return `${k}: []`
              return `${k}:\n${(v as string[]).map((item) => `  - ${item}`).join('\n')}`
            }
            return `${k}: ${v}`
          })
          .join('\n')

        const rebuilt = `---\n${yaml}\n---\n${body}`
        return rebuilt
      })

    fc.assert(
      fc.property(arbitraryWithMissingField, (input) => {
        const result = parseSpell(input)
        expect('kind' in result).toBe(true)
        expect((result as SpellError).kind).toBe('SpellError')
        expect((result as SpellError).message.length).toBeGreaterThan(0)
      }),
      { numRuns: 100 },
    )
  })

  // ---------------------------------------------------------------------------
  // Property 4: Type mismatch always errors
  // ---------------------------------------------------------------------------
  // Feature: wicked-grimoire, Property 4: Type mismatch always errors

  it('Property 4 — corrupting a field type produces a SpellError with a non-empty message', () => {
    // Validates: Requirements 3.5

    /**
     * Corrupt one field by replacing it with an incompatible type, then
     * manually serialize back to a YAML+body string so gray-matter can
     * parse the YAML but zod rejects the shape.
     */
    const corruptedArbitrary = fc
      .tuple(
        validSpellArbitrary,
        fc.integer({ min: 0, max: 2 }),
      )
      .map(([spell, corruptionKind]) => {
        const { body, ...frontMatter } = spell

        // Three corruption strategies:
        // 0 → languages becomes a plain string (not an array)
        // 1 → tone becomes a number
        // 2 → tools becomes a boolean
        let corrupted: Record<string, unknown>
        if (corruptionKind === 0) {
          corrupted = { ...frontMatter, languages: 'not-an-array' }
        } else if (corruptionKind === 1) {
          corrupted = { ...frontMatter, tone: 42 }
        } else {
          corrupted = { ...frontMatter, tools: true }
        }

        const yamlLines: string[] = []
        for (const [k, v] of Object.entries(corrupted)) {
          if (v === undefined) continue
          if (typeof v === 'boolean' || typeof v === 'number') {
            yamlLines.push(`${k}: ${v}`)
          } else if (Array.isArray(v)) {
            if ((v as unknown[]).length === 0) {
              yamlLines.push(`${k}: []`)
            } else {
              yamlLines.push(`${k}:`)
              for (const item of v as string[]) {
                yamlLines.push(`  - ${item}`)
              }
            }
          } else {
            yamlLines.push(`${k}: ${v}`)
          }
        }

        return `---\n${yamlLines.join('\n')}\n---\n${body}`
      })

    fc.assert(
      fc.property(corruptedArbitrary, (input) => {
        const result = parseSpell(input)
        expect('kind' in result).toBe(true)
        expect((result as SpellError).kind).toBe('SpellError')
        expect((result as SpellError).message.length).toBeGreaterThan(0)
      }),
      { numRuns: 100 },
    )
  })

  // ---------------------------------------------------------------------------
  // Property 5: No front-matter delimiters always errors
  // ---------------------------------------------------------------------------
  // Feature: wicked-grimoire, Property 5: No front-matter delimiters always errors

  it('Property 5 — a string without "---" delimiters always returns a SpellError', () => {
    // Validates: Requirements 3.4
    const noDelimiterArbitrary = fc
      .string()
      .filter((s) => !s.includes('---'))

    fc.assert(
      fc.property(noDelimiterArbitrary, (input) => {
        const result = parseSpell(input)
        expect('kind' in result).toBe(true)
        expect((result as SpellError).kind).toBe('SpellError')
        expect((result as SpellError).message.length).toBeGreaterThan(0)
      }),
      { numRuns: 200 },
    )
  })
})
