import { describe, expect, it } from 'vitest'
import type { AIProvider, Message } from '../../providers/types'
import type { Spell } from '../../parser/types'
import { ToolRegistry } from '../../registry/ToolRegistry'
import { ChatRunner } from '../ChatRunner'

const spell: Spell = {
  name: 'Shop helper',
  persona: 'You help shopkeepers.',
  languages: ['English', 'Pidgin'],
  tone: 'Warm',
  tools: ['log_sale'],
  starter_questions: [],
  demoReplies: ['Demo reply'],
  body: 'Rice costs 500 naira.',
}

async function collect(value: AsyncIterable<string>): Promise<string> {
  let output = ''
  for await (const chunk of value) output += chunk
  return output
}

describe('ChatRunner', () => {
  it('prepends the system prompt and streams ordinary provider output', async () => {
    let received: Message[] = []
    const provider: AIProvider = {
      async *generate(_spell, messages) {
        received = messages
        yield 'Hello'
        yield ' there'
      },
    }
    const runner = new ChatRunner(
      spell,
      [{ role: 'user', content: 'Hi' }],
      provider,
    )

    await expect(collect(runner.stream())).resolves.toBe('Hello there')
    expect(received[0]).toEqual({
      role: 'system',
      content: 'You help shopkeepers.\n\nRice costs 500 naira.\n\nRespond in a Warm tone.',
    })
    expect(received[1]).toEqual({ role: 'user', content: 'Hi' })
  })

  it('executes a declared tool and sends its result in the next provider request', async () => {
    const registry = new ToolRegistry()
    let saleLogged = false
    registry.register({
      name: 'log_sale',
      description: 'Record a sale',
      parameters: {
        type: 'object',
        properties: { item: { type: 'string' }, quantity: { type: 'integer' } },
        required: ['item', 'quantity'],
      },
      handler: (args) => {
        saleLogged = true
        return { recorded: true, item: args.item, quantity: args.quantity }
      },
    })

    const requests: Message[][] = []
    const provider: AIProvider = {
      async *generate(_spell, messages) {
        requests.push(messages)
        if (requests.length === 1) {
          yield '[[TOOL_'
          yield 'CALL]]{"name":"log_sale","args":{"item":"Rice","quantity":2}}'
          return
        }
        yield 'Sale recorded.'
      },
    }
    const runner = new ChatRunner(
      spell,
      [{ role: 'user', content: 'Record two bags of rice' }],
      provider,
      registry,
    )

    await expect(collect(runner.stream())).resolves.toBe('Sale recorded.')
    expect(saleLogged).toBe(true)
    expect(requests).toHaveLength(2)
    expect(requests[1].slice(-2)).toEqual([
      {
        role: 'assistant',
        content: '[[TOOL_CALL]]{"name":"log_sale","args":{"item":"Rice","quantity":2}}',
      },
      {
        role: 'tool',
        content: '{"name":"log_sale","result":{"recorded":true,"item":"Rice","quantity":2}}',
      },
    ])
  })

  it('does not execute undeclared or schema-invalid tool calls', async () => {
    let executed = false
    const registry = new ToolRegistry()
    registry.register({
      name: 'log_sale',
      description: 'Record a sale',
      parameters: {
        type: 'object',
        properties: { quantity: { type: 'integer', minimum: 1 } },
        required: ['quantity'],
      },
      handler: () => {
        executed = true
      },
    })
    const provider: AIProvider = {
      async *generate() {
        yield '[[TOOL_CALL]]{"name":"log_sale","args":{"quantity":0}}'
      },
    }
    const runner = new ChatRunner(spell, [], provider, registry)

    const result = await collect(runner.stream())
    expect(result).toContain('[[ERROR_NOTICE]]')
    expect(result).toContain('quantity must be at least 1')
    expect(executed).toBe(false)
  })

  it('preserves partial output and falls back to Demo Mode when the provider fails', async () => {
    const provider: AIProvider = {
      async *generate() {
        yield 'Partial reply.'
        throw new Error('network unavailable')
      },
    }
    const runner = new ChatRunner(spell, [], provider)

    const result = await collect(runner.stream())
    expect(result).toContain('Partial reply.')
    expect(result).toContain('[[ERROR_NOTICE]]')
    expect(result).toContain('Demo Mode is active for this session.')
    expect(result).toContain('Demo reply')
    expect(runner.demoFallbackActive).toBe(true)
  })

  it('falls back to Demo Mode when the first token times out', async () => {
    const provider: AIProvider = {
      async *generate() {
        await new Promise((resolve) => setTimeout(resolve, 50))
        yield 'Too late'
      },
    }
    const runner = new ChatRunner(spell, [], provider, new ToolRegistry(), { timeoutMs: 5 })

    const result = await collect(runner.stream())
    expect(result).toContain('[[ERROR_NOTICE]]')
    expect(result).toContain('Demo Mode is active for this session.')
    expect(result).toContain('Demo reply')
    expect(runner.demoFallbackActive).toBe(true)
  })
})
