import type { Spell } from '../parser/types'

export interface Message {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
}

export interface AIProvider {
  generate(spell: Spell, messages: Message[]): AsyncIterable<string>;
}

export type ProviderConfig =
  | { type: 'gemini' }
  | { type: 'groq' }
  | { type: 'byo'; apiKey: string }
  | { type: 'demo' }
