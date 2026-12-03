import type { ToolDefinition } from 'skeleton'

export function createStudyTools(): ToolDefinition[] {
  const explainTopic: ToolDefinition<{ topic: string }> = {
    name: 'explain_topic',
    description: 'Give a concise, beginner-friendly explanation of a study topic.',
    parameters: {
      type: 'object',
      properties: { topic: { type: 'string', minLength: 1, maxLength: 200 } },
      required: ['topic'],
      additionalProperties: false,
    },
    handler: ({ topic }) => {
      const cleanTopic = topic.trim().split(/\s+/).slice(0, 40).join(' ')
      return `A clear way to study ${cleanTopic} is to identify its main idea, explain each key term in your own words, and connect the ideas to a familiar example. Share your class notes for a more specific explanation.`
    },
  }

  const makeQuiz: ToolDefinition<{ topic: string; num_questions?: number }> = {
    name: 'make_quiz',
    description: 'Create a multiple-choice practice quiz with one marked correct answer per question.',
    parameters: {
      type: 'object',
      properties: {
        topic: { type: 'string', minLength: 1, maxLength: 200 },
        num_questions: { type: 'integer', minimum: 1, maximum: 20 },
      },
      required: ['topic'],
      additionalProperties: false,
    },
    handler: ({ topic, num_questions = 5 }) => {
      const cleanTopic = topic.trim().split(/\s+/).slice(0, 40).join(' ')
      return {
        topic: cleanTopic,
        questions: Array.from({ length: num_questions }, (_, index) => ({
          question: `Question ${index + 1}: Which approach best helps you understand ${cleanTopic}?`,
          choices: [
            'Explain its main idea and connect it to an example.',
            'Memorize words without checking what they mean.',
            'Skip the topic and guess every answer.',
            'Copy a paragraph without reviewing it.',
          ],
          correctAnswer: 'A',
        })),
      }
    },
  }

  const summarizeNotes: ToolDefinition<{ notes: string }> = {
    name: 'summarize_notes',
    description: 'Turn study notes into three to seven concise bullet points.',
    parameters: {
      type: 'object',
      properties: { notes: { type: 'string', minLength: 1, maxLength: 10000 } },
      required: ['notes'],
      additionalProperties: false,
    },
    handler: ({ notes }) => {
      const sentences = notes
        .split(/(?<=[.!?])\s+|\r?\n/)
        .map((sentence) => sentence.trim())
        .filter(Boolean)
        .slice(0, 7)
      const source = sentences[0] ?? notes.trim()
      while (sentences.length < 3) {
        const label = ['Key point', 'Revision note', 'Remember'][sentences.length]
        sentences.push(`${label}: ${source.replace(/[.!?]+$/, '')}.`)
      }
      return sentences.map((sentence) => `- ${sentence}`).join('\n')
    },
  }

  return [explainTopic, makeQuiz, summarizeNotes]
}
