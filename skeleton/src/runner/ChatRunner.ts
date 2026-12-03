import type { Spell } from '../parser/types'
import type { Message, AIProvider } from '../providers/types'
import { DemoProvider } from '../providers/DemoProvider'
import { ToolRegistry } from '../registry/ToolRegistry'

const TOOL_CALL_PREFIX = '[[TOOL_CALL]]'
const ERROR_NOTICE_PREFIX = '[[ERROR_NOTICE]] '

interface ToolCall {
  name: string
  args: unknown
}

type ProviderEvent =
  | { type: 'text'; text: string }
  | { type: 'tool'; call: ToolCall }
  | { type: 'timeout' }

interface ChatRunnerOptions {
  timeoutMs?: number
  maxToolCalls?: number
}

class ToolCallError extends Error {}
const TIMEOUT = Symbol('provider-timeout')

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

async function* readProviderResponse(
  provider: AIProvider,
  spell: Spell,
  messages: Message[],
  timeoutMs: number,
): AsyncIterable<ProviderEvent> {
  const iterator = provider.generate(spell, messages)[Symbol.asyncIterator]()
  let firstResult: IteratorResult<string> | undefined
  let timer: ReturnType<typeof setTimeout> | undefined

  const first = await Promise.race([
    iterator.next(),
    new Promise<typeof TIMEOUT>((resolve) => {
      timer = setTimeout(() => resolve(TIMEOUT), timeoutMs)
    }),
  ])
  if (timer !== undefined) clearTimeout(timer)

  if (first === TIMEOUT) {
    void Promise.resolve(iterator.return?.()).catch(() => undefined)
    yield { type: 'timeout' }
    return
  }
  firstResult = first

  let pending = ''
  let toolPayload = ''
  let isToolCall = false
  let receivedOutput = false
  let result: IteratorResult<string> | undefined = firstResult

  while (result && !result.done) {
    const chunk = result.value
    if (chunk) {
      receivedOutput = true
      if (isToolCall) {
        toolPayload += chunk
      } else {
        pending += chunk
        if (pending.startsWith(TOOL_CALL_PREFIX)) {
          if (pending.length >= TOOL_CALL_PREFIX.length) {
            isToolCall = true
            toolPayload = pending.slice(TOOL_CALL_PREFIX.length)
            pending = ''
          }
        } else if (!TOOL_CALL_PREFIX.startsWith(pending)) {
          yield { type: 'text', text: pending }
          pending = ''
        }
      }
    }

    result = await iterator.next()
  }

  if (!receivedOutput) {
    throw new Error('Provider returned an empty response.')
  }

  if (isToolCall) {
    let parsed: unknown
    try {
      parsed = JSON.parse(toolPayload.trim())
    } catch {
      throw new ToolCallError('Provider returned malformed tool-call JSON.')
    }

    if (!isRecord(parsed) || typeof parsed.name !== 'string') {
      throw new ToolCallError('Provider tool call must include a string name and arguments.')
    }
    const args = parsed.args ?? parsed.arguments
    if (!isRecord(args)) {
      throw new ToolCallError(`Tool call "${parsed.name}" must include an arguments object.`)
    }
    yield { type: 'tool', call: { name: parsed.name, args } }
    return
  }

  if (pending) yield { type: 'text', text: pending }
}

function errorNotice(message: string): string {
  return `${ERROR_NOTICE_PREFIX}${message}`
}

export class ChatRunner {
  demoFallbackActive = false
  private readonly timeoutMs: number
  private readonly maxToolCalls: number

  constructor(
    private readonly spell: Spell,
    private readonly messages: Message[],
    private readonly provider: AIProvider,
    private readonly tools = new ToolRegistry(),
    options: ChatRunnerOptions = {},
  ) {
    this.timeoutMs = options.timeoutMs ?? 30_000
    this.maxToolCalls = options.maxToolCalls ?? 5
  }

  async *stream(): AsyncIterable<string> {
    const availableTools = this.tools
      .getSchemas()
      .filter((tool) => this.spell.tools.includes(tool.name))
    const systemPrompt = [
      this.spell.persona,
      this.spell.body,
      `Respond in a ${this.spell.tone} tone.`,
    ]

    if (availableTools.length) {
      systemPrompt.push(
        'When a tool is needed, respond only with [[TOOL_CALL]] followed by one JSON object shaped as {"name":"tool_name","args":{}}. Do not invent tools. Available tools: ' +
          JSON.stringify(availableTools),
      )
    }

    const history: Message[] = [
      { role: 'system', content: systemPrompt.join('\n\n') },
      ...this.messages,
    ]
    let activeProvider = this.provider
    let toolCalls = 0

    while (true) {
      let nextToolCall: ToolCall | undefined
      let shouldRetryWithDemo = false

      try {
        for await (const event of readProviderResponse(
          activeProvider,
          this.spell,
          history,
          this.timeoutMs,
        )) {
          if (event.type === 'text') {
            yield event.text
            continue
          }

          if (event.type === 'timeout') {
            if (activeProvider instanceof DemoProvider) {
              yield errorNotice(`The provider did not respond within ${this.timeoutMs / 1000} seconds.`)
              return
            }
            this.demoFallbackActive = true
            activeProvider = new DemoProvider()
            yield errorNotice('The provider did not respond in time. Demo Mode is active for this session.')
            shouldRetryWithDemo = true
            break
          }

          nextToolCall = event.call
        }
      } catch (error) {
        if (error instanceof ToolCallError) {
          yield errorNotice(error.message)
          return
        }
        if (activeProvider instanceof DemoProvider) throw error
        this.demoFallbackActive = true
        activeProvider = new DemoProvider()
        yield errorNotice('The provider failed. Demo Mode is active for this session.')
        shouldRetryWithDemo = true
      }

      if (shouldRetryWithDemo) continue
      if (!nextToolCall) return

      if (!this.spell.tools.includes(nextToolCall.name)) {
        yield errorNotice(`The assistant requested undeclared tool "${nextToolCall.name}".`)
        return
      }
      if (++toolCalls > this.maxToolCalls) {
        yield errorNotice(`The assistant exceeded the limit of ${this.maxToolCalls} tool calls.`)
        return
      }

      const validationErrors = this.tools.validate(nextToolCall.name, nextToolCall.args)
      if (validationErrors.length) {
        yield errorNotice(`Invalid tool call: ${validationErrors.join('; ')}.`)
        return
      }

      history.push({
        role: 'assistant',
        content: `${TOOL_CALL_PREFIX}${JSON.stringify(nextToolCall)}`,
      })

      let toolResult: unknown
      try {
        toolResult = await this.tools.execute(nextToolCall.name, nextToolCall.args)
      } catch (error) {
        toolResult = {
          error: error instanceof Error ? error.message : String(error),
        }
      }

      history.push({
        role: 'tool',
        content: JSON.stringify({ name: nextToolCall.name, result: toolResult }),
      })
    }
  }
}
