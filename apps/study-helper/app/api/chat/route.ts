import { createChatResponse, createProvider, parseSpell, ToolRegistry } from 'skeleton'
import type { Message } from 'skeleton'
import { createStudyTools } from '../../../tools/studyTools'

export const runtime = 'nodejs'

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isMessage(value: unknown): value is Message {
  return isRecord(value) &&
    (value.role === 'user' || value.role === 'assistant' || value.role === 'tool') &&
    typeof value.content === 'string'
}

function isChatRequest(
  value: unknown,
): value is { spellText: string; messages: Message[]; provider: 'gemini' | 'groq' } {
  return isRecord(value) &&
    Object.keys(value).every((key) => ['spellText', 'messages', 'provider'].includes(key)) &&
    typeof value.spellText === 'string' &&
    Array.isArray(value.messages) &&
    value.messages.every(isMessage) &&
    (value.provider === 'gemini' || value.provider === 'groq')
}

export async function POST(request: Request): Promise<Response> {
  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return Response.json({ error: 'Request body must be valid JSON.' }, { status: 400 })
  }

  if (!isChatRequest(payload)) {
    return Response.json({ error: 'Spell, messages, and an environment provider are required.' }, { status: 400 })
  }

  const parsedSpell = parseSpell(payload.spellText)
  if ('kind' in parsedSpell) {
    return Response.json({ error: parsedSpell.message }, { status: 400 })
  }

  try {
    const registry = new ToolRegistry()
    for (const tool of createStudyTools()) registry.register(tool)
    const provider = createProvider({ type: payload.provider })
    return createChatResponse(parsedSpell, payload.messages, provider, registry)
  } catch {
    return Response.json(
      { error: 'The selected provider is not configured or could not be started.' },
      { status: 503 },
    )
  }
}
