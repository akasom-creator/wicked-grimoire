import { z } from 'zod'

export const SpellSchema = z.object({
  name: z.string(),
  persona: z.string(),
  languages: z.array(z.string()).min(1),
  tone: z.string(),
  tools: z.array(z.string()),
  starter_questions: z.array(z.string()),
  version: z.string().optional(),
  demoReplies: z.array(z.string()).default([]),
})
