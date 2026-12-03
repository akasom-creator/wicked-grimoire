import { describe, it, expect } from 'vitest'
import { parseSpell } from '../parseSpell'
import type { Spell, SpellError } from '../types'

// A complete valid .spell.md string with all required fields
const VALID_SPELL = `---
name: Test Wizard
persona: You are a helpful test wizard.
languages:
  - English
  - French
tone: Friendly and clear
tools:
  - lookup
  - calculate
starter_questions:
  - How can I help you today?
  - What would you like to test?
version: "1.0.0"
demoReplies:
  - This is a demo reply.
  - Another scripted response.
---

## Knowledge Base

This is the spell body containing knowledge.
`

describe('parseSpell', () => {
  it('parses a valid spell correctly', () => {
    const result = parseSpell(VALID_SPELL)

    // Should be a Spell, not a SpellError
    expect('kind' in result).toBe(false)

    const spell = result as Spell
    expect(spell.name).toBe('Test Wizard')
    expect(spell.persona).toBe('You are a helpful test wizard.')
    expect(spell.languages).toEqual(['English', 'French'])
    expect(spell.tone).toBe('Friendly and clear')
    expect(spell.tools).toEqual(['lookup', 'calculate'])
    expect(spell.starter_questions).toEqual([
      'How can I help you today?',
      'What would you like to test?',
    ])
    expect(spell.version).toBe('1.0.0')
    expect(spell.demoReplies).toEqual([
      'This is a demo reply.',
      'Another scripted response.',
    ])
    expect(spell.body).toContain('Knowledge Base')
  })

  it('defaults demoReplies to [] when absent from front-matter', () => {
    const input = `---
name: Minimal Spell
persona: A minimal persona.
languages:
  - English
tone: Calm
tools: []
starter_questions: []
---

Body text here.
`
    const result = parseSpell(input)

    expect('kind' in result).toBe(false)
    const spell = result as Spell
    expect(spell.demoReplies).toEqual([])
  })

  it('returns a SpellError naming the missing field when a required field is omitted', () => {
    // Omit 'persona'
    const input = `---
name: No Persona Spell
languages:
  - English
tone: Calm
tools: []
starter_questions: []
---

Body.
`
    const result = parseSpell(input)

    expect('kind' in result).toBe(true)
    const err = result as SpellError
    expect(err.kind).toBe('SpellError')
    expect(err.message).toContain('persona')
  })

  it('returns a SpellError referencing "languages" when languages is a string instead of an array', () => {
    const input = `---
name: Bad Languages Spell
persona: A persona.
languages: English
tone: Calm
tools: []
starter_questions: []
---

Body.
`
    const result = parseSpell(input)

    expect('kind' in result).toBe(true)
    const err = result as SpellError
    expect(err.kind).toBe('SpellError')
    expect(err.message).toContain('languages')
  })

  it('identifies the index of a non-string language', () => {
    const input = `---
name: Bad Language Entry
persona: A persona.
languages:
  - English
  - 42
tone: Calm
tools: []
starter_questions: []
---
Body.
`

    const result = parseSpell(input)

    expect('kind' in result).toBe(true)
    expect((result as SpellError).message).toContain('languages[1]')
    expect((result as SpellError).message).toContain('expected string')
  })

  it('returns a SpellError when the YAML front-matter is syntactically invalid', () => {
    // Unclosed array bracket makes YAML invalid
    const input = `---
name: [unclosed
---

Body.
`
    const result = parseSpell(input)

    expect('kind' in result).toBe(true)
    const err = result as SpellError
    expect(err.kind).toBe('SpellError')
  })

  it('never throws on arbitrary string inputs and always returns a SpellError for invalid inputs', () => {
    const inputs = [
      '',
      'hello',
      '---\n---',
      'x'.repeat(10_000),
    ]

    for (const input of inputs) {
      let result: Spell | SpellError | undefined
      let threw = false

      try {
        result = parseSpell(input)
      } catch {
        threw = true
      }

      expect(threw, `parseSpell threw on input: ${JSON.stringify(input.slice(0, 40))}`).toBe(false)
      expect(result).toBeDefined()
      expect('kind' in result!).toBe(true)
      expect((result as SpellError).kind).toBe('SpellError')
    }
  })
})
