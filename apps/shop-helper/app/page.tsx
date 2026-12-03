import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { AssistantWorkspace } from 'skeleton/client'
import { createShopTools } from '../tools/shopTools'

export const dynamic = 'force-dynamic'

const demoResults: Record<string, unknown> = {
  log_sale: {
    demo: true,
    recorded: false,
    message: 'Demo Mode: sample sale shown only; no file was changed.',
  },
  check_stock: { demo: true, item: 'Rice (1 kg)', count: 42 },
  draft_customer_reply: {
    demo: true,
    language: 'Pidgin',
    reply: 'No wahala, we go check am for you sharp sharp.',
  },
}

export default async function Home() {
  const initialSpellText = await readFile(join(process.cwd(), 'spells', 'shop.spell.md'), 'utf8')
  const tools = createShopTools().map(({ name, description, parameters }) => ({
    name,
    description,
    parameters,
    demoResult: demoResults[name],
  }))

  return (
    <AssistantWorkspace
      appName="Shop Helper"
      description="A spell-powered assistant for Nigerian traders."
      initialSpellText={initialSpellText}
      tools={tools}
      geminiAvailable={Boolean(process.env.GEMINI_API_KEY?.trim())}
      groqAvailable={Boolean(process.env.GROQ_API_KEY?.trim())}
      chatEndpoint="/api/chat"
      toolEndpoint="/api/tools"
    />
  )
}
