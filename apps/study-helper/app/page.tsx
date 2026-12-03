import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { AssistantWorkspace } from 'skeleton/client'
import { createStudyTools } from '../tools/studyTools'

export const dynamic = 'force-dynamic'

const demoResults: Record<string, unknown> = {
  explain_topic: {
    demo: true,
    explanation: 'Break the topic into key ideas, define each new term, and connect it to an example.',
  },
  make_quiz: {
    demo: true,
    questions: [{
      question: 'Which approach helps you understand a topic?',
      choices: [
        'Explain its main idea and connect it to an example.',
        'Memorize words without checking what they mean.',
        'Skip the topic and guess every answer.',
        'Copy a paragraph without reviewing it.',
      ],
      correctAnswer: 'A',
    }],
  },
  summarize_notes: {
    demo: true,
    bullets: [
      'Identify the main idea in the notes.',
      'Review the key terms and how they connect.',
      'Practise explaining the ideas in your own words.',
    ],
  },
}

export default async function Home() {
  const initialSpellText = await readFile(join(process.cwd(), 'spells', 'study.spell.md'), 'utf8')
  const tools = createStudyTools().map(({ name, description, parameters }) => ({
    name,
    description,
    parameters,
    demoResult: demoResults[name],
  }))

  return (
    <AssistantWorkspace
      appName="Study Helper"
      description="A spell-powered study assistant for students."
      initialSpellText={initialSpellText}
      tools={tools}
      geminiAvailable={Boolean(process.env.GEMINI_API_KEY?.trim())}
      groqAvailable={Boolean(process.env.GROQ_API_KEY?.trim())}
      chatEndpoint="/api/chat"
      toolEndpoint="/api/tools"
    />
  )
}
