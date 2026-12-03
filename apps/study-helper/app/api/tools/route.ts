import { parseSpell, ToolRegistry } from 'skeleton'
import { createStudyTools } from '../../../tools/studyTools'

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export async function POST(request: Request): Promise<Response> {
  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return Response.json({ error: 'Request body must be valid JSON.' }, { status: 400 })
  }

  if (
    !isRecord(payload) ||
    Object.keys(payload).some((key) => !['name', 'args', 'spellText'].includes(key)) ||
    typeof payload.name !== 'string' ||
    !isRecord(payload.args) ||
    typeof payload.spellText !== 'string'
  ) {
    return Response.json({ error: 'A tool name, argument object, and spell are required.' }, { status: 400 })
  }

  const spell = parseSpell(payload.spellText)
  if ('kind' in spell) {
    return Response.json({ error: spell.message }, { status: 400 })
  }
  if (!spell.tools.includes(payload.name)) {
    return Response.json({ error: `Tool "${payload.name}" is not declared in this spell.` }, { status: 400 })
  }

  const registry = new ToolRegistry()
  for (const tool of createStudyTools()) registry.register(tool)

  try {
    const result = await registry.execute(payload.name, payload.args)
    return Response.json({ result })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'The tool could not complete its request.'
    return Response.json({ error: message }, { status: 400 })
  }
}
