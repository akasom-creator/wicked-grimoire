import type { AIProvider, Message } from './types'
import type { Spell } from '../parser/types'

// Gemini REST streaming endpoint (generateContent with server-sent events)
const GEMINI_STREAM_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent'

function buildSystemPrompt(spell: Spell): string {
  return `${spell.persona}\n\n${spell.body}\n\nRespond in a ${spell.tone} tone.`
}

function messagesToGeminiContents(
  systemPrompt: string,
  messages: Message[],
): unknown[] {
  const contents: unknown[] = [
    { role: 'user', parts: [{ text: systemPrompt }] },
    { role: 'model', parts: [{ text: 'Understood.' }] },
  ]

  for (const msg of messages.filter((message) => message.role !== 'system')) {
    const role = msg.role === 'assistant' ? 'model' : 'user'
    contents.push({ role, parts: [{ text: msg.content }] })
  }

  return contents
}

export class GeminiProvider implements AIProvider {
  private readonly apiKey: string

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY
    if (!apiKey?.trim()) {
      throw new Error(
        'GEMINI_API_KEY environment variable is absent or empty. ' +
          'Set GEMINI_API_KEY before instantiating GeminiProvider.',
      )
    }
    this.apiKey = apiKey
  }

  async *generate(spell: Spell, messages: Message[]): AsyncIterable<string> {
    const systemPrompt = messages.find((message) => message.role === 'system')?.content
      ?? buildSystemPrompt(spell)
    const contents = messagesToGeminiContents(systemPrompt, messages)

    const response = await fetch(`${GEMINI_STREAM_URL}?alt=sse`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': this.apiKey,
      },
      body: JSON.stringify({ contents }),
    })

    if (!response.ok) {
      throw new Error(
        `GeminiProvider: Gemini API responded with status ${response.status}.`,
      )
    }

    if (!response.body) {
      throw new Error('GeminiProvider: Response body is null; cannot stream.')
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let receivedText = false
    let streamFinished = false

    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) {
          streamFinished = true
          break
        }

        buffer += decoder.decode(value, { stream: true })

        const lines = buffer.split(/\r?\n/)
        buffer = lines.pop() ?? ''

        for (const line of lines) {
          if (!line.startsWith('data:')) continue
          const jsonStr = line.slice('data:'.length).trim()
          if (!jsonStr || jsonStr === '[DONE]') continue

          const text = extractText(JSON.parse(jsonStr) as unknown)
          if (text) {
            receivedText = true
            yield text
          }
        }
      }

      buffer += decoder.decode()
      if (buffer.startsWith('data:')) {
        const jsonStr = buffer.slice('data:'.length).trim()
        if (jsonStr && jsonStr !== '[DONE]') {
          const text = extractText(JSON.parse(jsonStr) as unknown)
          if (text) {
            receivedText = true
            yield text
          }
        }
      }
      if (!receivedText) {
        throw new Error('GeminiProvider returned an empty text stream.')
      }
    } finally {
      try {
        if (!streamFinished) await reader.cancel()
      } finally {
        reader.releaseLock()
      }
    }
  }
}

function extractText(chunk: unknown): string {
  if (
    chunk !== null &&
    typeof chunk === 'object' &&
    'candidates' in chunk &&
    Array.isArray((chunk as { candidates: unknown[] }).candidates)
  ) {
    const candidate = (chunk as { candidates: unknown[] }).candidates[0]
    if (
      candidate !== null &&
      typeof candidate === 'object' &&
      'content' in candidate
    ) {
      const content = (candidate as { content: unknown }).content
      if (
        content !== null &&
        typeof content === 'object' &&
        'parts' in content &&
        Array.isArray((content as { parts: unknown[] }).parts)
      ) {
        const parts = (content as { parts: unknown[] }).parts
        return parts
          .filter(
            (p): p is { text: string } =>
              p !== null &&
              typeof p === 'object' &&
              'text' in p &&
              typeof (p as { text: unknown }).text === 'string',
          )
          .map((p) => p.text)
          .join('')
      }
    }
  }
  return ''
}
