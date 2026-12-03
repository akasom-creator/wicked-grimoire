import { ByoKeyProvider } from './ByoKeyProvider'
import { DemoProvider } from './DemoProvider'
import { GeminiProvider } from './GeminiProvider'
import { GroqProvider } from './GroqProvider'
import type { AIProvider, ProviderConfig } from './types'

export function createProvider(config: ProviderConfig): AIProvider {
  switch (config.type) {
    case 'gemini':
      return new GeminiProvider()
    case 'groq':
      return new GroqProvider()
    case 'byo':
      return new ByoKeyProvider(config.apiKey)
    case 'demo':
      return new DemoProvider()
    default:
      throw new Error('Unrecognized provider type.')
  }
}
