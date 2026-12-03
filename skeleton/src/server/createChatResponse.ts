import type { Spell } from '../parser/types'
import type { AIProvider, Message } from '../providers/types'
import { ToolRegistry } from '../registry/ToolRegistry'
import { ChatRunner } from '../runner/ChatRunner'

export function createChatResponse(
  spell: Spell,
  messages: Message[],
  provider: AIProvider,
  tools: ToolRegistry,
): Response {
  const runner = new ChatRunner(spell, messages, provider, tools)
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const token of runner.stream()) {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ type: 'token', token })}\n\n`),
          )
        }
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'done' })}\n\n`))
      } catch {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({
            type: 'error',
            message: 'The assistant could not complete this response.',
          })}\n\n`),
        )
      } finally {
        controller.close()
      }
    },
  })

  return new Response(body, {
    headers: {
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'Content-Type': 'text/event-stream; charset=utf-8',
    },
  })
}
