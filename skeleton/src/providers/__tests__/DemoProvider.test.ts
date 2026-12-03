import { describe, expect, it } from 'vitest'
import type { Message } from '../types'
import { DemoProvider } from '../DemoProvider'
import type { Spell } from '../../parser/types'

const spell: Spell = {
  name: 'Test spell',
  persona: 'Helpful assistant',
  languages: ['English'],
  tone: 'Friendly',
  tools: [],
  starter_questions: [],
  demoReplies: ['First reply', 'Second reply'],
  body: 'Knowledge',
}

const messages: Message[] = [{ role: 'user', content: 'Hello' }]

async function collect(value: AsyncIterable<string>): Promise<string[]> {
  const replies: string[] = []
  for await (const reply of value) replies.push(reply)
  return replies
}

describe('DemoProvider', () => {
  it('cycles through scripted replies in round-robin order', async () => {
    const provider = new DemoProvider()

    await expect(collect(provider.generate(spell, messages))).resolves.toEqual(['First reply'])
    await expect(collect(provider.generate(spell, messages))).resolves.toEqual(['Second reply'])
    await expect(collect(provider.generate(spell, messages))).resolves.toEqual(['First reply'])
  })

  it('returns a clear fallback when the spell has no scripted replies', async () => {
    const provider = new DemoProvider()
    const emptySpell = { ...spell, demoReplies: [] }

    await expect(collect(provider.generate(emptySpell, messages))).resolves.toEqual([
      'No demo content is configured for this Spell.',
    ])
  })
})
