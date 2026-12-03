import Groq from 'groq-sdk'
import type { AIProvider, Message } from './types'
import type { Spell } from '../parser/types'

function buildSystemPrompt(spell: Spell): string {
  return `${spell.persona}\n\n${spell.body}\n\nRespond in a ${spell.tone} tone.`
}

function toGroqMessages(
  spell: Spell,
  messages: Message[],
): Groq.Chat.ChatCompletionMessageParam[] {
  const prompt = messages.find((message) => message.role === 'system')?.content
    ?? buildSystemPrompt(spell)
  const system: Groq.Chat.ChatCompletionSystemMessageParam = {
    role: 'system',
    content: prompt,
  }

  const history: Groq.Chat.ChatCompletionMessageParam[] = messages
    .filter((message) => message.role !== 'system')
    .map((message) =>
      message.role === 'assistant'
        ? { role: 'assistant', content: message.content }
        : { role: 'user', content: message.content },
    )

  return [system, ...history]
}

export class GroqProvider implements AIProvider {
  private client: Groq

  constructor() {
    const apiKey = process.env.GROQ_API_KEY
    if (!apiKey?.trim()) {
      throw new Error(
        'GROQ_API_KEY environment variable is absent or empty. ' +
        'Set GROQ_API_KEY before instantiating GroqProvider.',
      )
    }
    this.client = new Groq({ apiKey })
  }

  async *generate(spell: Spell, messages: Message[]): AsyncIterable<string> {
    const groqMessages = toGroqMessages(spell, messages)

    const stream = await this.client.chat.completions.create({
      model: 'llama-3.1-8b-instant',
      messages: groqMessages,
      stream: true,
    })

    let receivedText = false
    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content
      if (content) {
        receivedText = true
        yield content
      }
    }
    if (!receivedText) {
      throw new Error('GroqProvider returned an empty text stream.')
    }
  }
}
