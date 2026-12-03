import type { AIProvider, Message } from './types'
import type { Spell } from '../parser/types'

const FALLBACK = 'No demo content is configured for this Spell.'

export class DemoProvider implements AIProvider {
  private index = 0

  async *generate(spell: Spell, _messages: Message[]): AsyncIterable<string> {
    const replies = spell.demoReplies

    const reply = replies.length > 0
      ? replies[this.index++ % replies.length]
      : FALLBACK

    yield reply
  }
}
