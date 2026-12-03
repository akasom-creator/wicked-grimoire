import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Message } from '../types'
import type { Spell } from '../../parser/types'

const groqMock = vi.hoisted(() => ({
  constructor: vi.fn(),
  create: vi.fn(),
}))

vi.mock('groq-sdk', () => ({
  default: class MockGroq {
    chat = { completions: { create: groqMock.create } }

    constructor(options: unknown) {
      groqMock.constructor(options)
    }
  },
}))

import { ByoKeyProvider } from '../ByoKeyProvider'
import { createProvider } from '../createProvider'
import { DemoProvider } from '../DemoProvider'
import { GeminiProvider } from '../GeminiProvider'
import { GroqProvider } from '../GroqProvider'

const spell: Spell = {
  name: 'Test assistant',
  persona: 'A helpful assistant.',
  languages: ['English'],
  tone: 'clear',
  tools: [],
  starter_questions: [],
  demoReplies: ['A demo reply.'],
  body: 'Use only these notes.',
}

const messages: Message[] = [
  { role: 'system', content: 'System prompt supplied by ChatRunner.' },
  { role: 'user', content: 'Hello' },
]

async function collect(value: AsyncIterable<string>): Promise<string[]> {
  const chunks: string[] = []
  for await (const chunk of value) chunks.push(chunk)
  return chunks
}

function geminiResponse(text: string): Response {
  const event = JSON.stringify({
    candidates: [{ content: { parts: [{ text }] } }],
  })
  return new Response(`data: ${event}\n\n`, {
    headers: { 'Content-Type': 'text/event-stream' },
  })
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('GeminiProvider', () => {
  it.each(['', '   '])('rejects a missing or blank environment key', (key) => {
    vi.stubEnv('GEMINI_API_KEY', key)
    expect(() => new GeminiProvider()).toThrow('GEMINI_API_KEY')
  })

  it('streams text with the environment key in an auth header, not the URL or prompt', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'env-test-key')
    const fetchMock = vi.fn().mockResolvedValue(geminiResponse('Hello'))
    vi.stubGlobal('fetch', fetchMock)
    const provider = new GeminiProvider()

    await expect(collect(provider.generate(spell, messages))).resolves.toEqual(['Hello'])

    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).not.toContain('env-test-key')
    expect(new Headers(init?.headers).get('x-goog-api-key')).toBe('env-test-key')
    const body = JSON.parse(String(init?.body)) as {
      contents: Array<{ parts?: Array<{ text: string }> }>
    }
    expect(body.contents[0].parts?.[0].text).toBe('System prompt supplied by ChatRunner.')
    expect(body.contents).toHaveLength(3)
  })

  it('rejects malformed provider events instead of silently skipping them', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'env-test-key')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response('data: not-json\n\n'),
    ))

    await expect(collect(new GeminiProvider().generate(spell, messages))).rejects.toThrow()
  })
})

describe('GroqProvider', () => {
  it('requires GROQ_API_KEY and passes it to the SDK without making a request', () => {
    vi.stubEnv('GROQ_API_KEY', '')
    expect(() => new GroqProvider()).toThrow('GROQ_API_KEY')
    expect(groqMock.constructor).not.toHaveBeenCalled()

    vi.stubEnv('GROQ_API_KEY', 'groq-env-test-key')
    new GroqProvider()
    expect(groqMock.constructor).toHaveBeenCalledWith({ apiKey: 'groq-env-test-key' })
    expect(groqMock.create).not.toHaveBeenCalled()
  })

  it('streams mocked SDK chunks and forwards ChatRunner messages as a single system prompt', async () => {
    vi.stubEnv('GROQ_API_KEY', 'groq-env-test-key')
    groqMock.create.mockResolvedValue((async function* () {
      yield { choices: [{ delta: { content: 'Groq ' } }] }
      yield { choices: [{ delta: { content: 'reply' } }] }
    })())
    const provider = new GroqProvider()

    await expect(collect(provider.generate(spell, messages))).resolves.toEqual(['Groq ', 'reply'])
    const request = groqMock.create.mock.calls[0][0]
    expect(request.model).toBe('llama-3.1-8b-instant')
    expect(request.messages[0]).toEqual({
      role: 'system',
      content: 'System prompt supplied by ChatRunner.',
    })
    expect(request.messages).toHaveLength(2)
  })
})

describe('ByoKeyProvider', () => {
  it('rejects an empty key and sends a supplied key only to Gemini auth headers', async () => {
    expect(() => new ByoKeyProvider('  ')).toThrow('apiKey must not be empty')
    vi.stubEnv('GEMINI_API_KEY', 'must-not-be-used')
    const fetchMock = vi.fn().mockResolvedValue(geminiResponse('BYO reply'))
    vi.stubGlobal('fetch', fetchMock)
    const provider = new ByoKeyProvider('browser-memory-key')

    await expect(collect(provider.generate(spell, messages))).resolves.toEqual(['BYO reply'])

    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).not.toContain('browser-memory-key')
    expect(new Headers(init?.headers).get('x-goog-api-key')).toBe('browser-memory-key')
    expect(String(init?.body)).not.toContain('browser-memory-key')
  })
})

describe('createProvider', () => {
  it('creates each provider using only the required key source', () => {
    vi.stubEnv('GEMINI_API_KEY', 'gemini-env-test-key')
    vi.stubEnv('GROQ_API_KEY', 'groq-env-test-key')

    expect(createProvider({ type: 'gemini' })).toBeInstanceOf(GeminiProvider)
    expect(createProvider({ type: 'groq' })).toBeInstanceOf(GroqProvider)
    expect(createProvider({ type: 'byo', apiKey: 'temporary-key' })).toBeInstanceOf(ByoKeyProvider)
    expect(createProvider({ type: 'demo' })).toBeInstanceOf(DemoProvider)
  })

  it('rejects unknown runtime provider values', () => {
    expect(() => createProvider({ type: 'invalid' } as never))
      .toThrow('Unrecognized provider type')
  })

  it('does not require environment keys for Demo Mode', () => {
    vi.stubEnv('GEMINI_API_KEY', '')
    vi.stubEnv('GROQ_API_KEY', '')

    expect(createProvider({ type: 'demo' })).toBeInstanceOf(DemoProvider)
  })
})
