import { z } from 'zod'
import { SpellSchema } from './SpellSchema'

export type Spell = z.infer<typeof SpellSchema> & { body: string }

export interface SpellError {
  kind: 'SpellError'
  message: string
}
