import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const providerState = vi.hoisted(() => ({
  calls: 0,
  reply: 'Mocked study assistant reply.',
}))

vi.mock('skeleton', async (importOriginal) => {
  const actual = await importOriginal<typeof import('skeleton')>()
  return {
    ...actual,
    createProvider: () => ({
      async *generate() {
        providerState.calls += 1
        yield providerState.reply
      },
    }),
  }
})

import { POST as chatPost } from './route'
import { POST as toolPost } from '../tools/route'

const spellText = readFileSync(join(process.cwd(), 'spells', 'study.spell.md'), 'utf8')

afterEach(() => {
  providerState.calls = 0
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('study helper API', () => {
  it('streams a mocked provider response without making an external API call', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const response = await chatPost(new Request('http://localhost/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        spellText,
        messages: [{ role: 'user', content: 'Explain photosynthesis.' }],
        provider: 'groq',
      }),
    }))

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('text/event-stream')
    const events = await response.text()
    expect(events).toContain('"token":"Mocked study assistant reply."')
    expect(events).toContain('"type":"done"')
    expect(providerState.calls).toBe(1)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('executes a declared study tool through the app tool endpoint', async () => {
    const response = await toolPost(new Request('http://localhost/api/tools', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        spellText,
        name: 'make_quiz',
        args: { topic: 'fractions', num_questions: 2 },
      }),
    }))

    expect(response.status).toBe(200)
    const payload = await response.json() as {
      result: { questions: Array<{ choices: string[]; correctAnswer: string }> }
    }
    expect(payload.result.questions).toHaveLength(2)
    expect(payload.result.questions[0].choices).toHaveLength(4)
    expect(payload.result.questions[0].correctAnswer).toBe('A')
  })

  it('rejects quiz sizes outside the one-to-twenty limit', async () => {
    const response = await toolPost(new Request('http://localhost/api/tools', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        spellText,
        name: 'make_quiz',
        args: { topic: 'fractions', num_questions: 21 },
      }),
    }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({
      error: expect.stringContaining('num_questions must be at most 20'),
    })
  })
})
