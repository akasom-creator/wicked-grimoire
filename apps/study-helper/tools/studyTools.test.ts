import { describe, expect, it } from 'vitest'
import { createStudyTools } from './studyTools'

const tools = createStudyTools()

describe('study tools', () => {
  it('returns a concise explanation', () => {
    const tool = tools.find((entry) => entry.name === 'explain_topic')
    expect(tool).toBeDefined()

    const result = String(tool!.handler({ topic: 'photosynthesis' }))
    expect(result.split(/\s+/).length).toBeLessThanOrEqual(300)
    expect(result).toContain('photosynthesis')
  })

  it('creates five questions by default with four choices and one marked answer', () => {
    const tool = tools.find((entry) => entry.name === 'make_quiz')
    expect(tool).toBeDefined()

    const result = tool!.handler({ topic: 'fractions' }) as {
      questions: Array<{ choices: string[]; correctAnswer: string }>
    }
    expect(result.questions).toHaveLength(5)
    for (const question of result.questions) {
      expect(question.choices).toHaveLength(4)
      expect(question.correctAnswer).toBe('A')
    }
  })

  it('respects the requested quiz size and returns three to seven single-sentence bullets', () => {
    const quizTool = tools.find((entry) => entry.name === 'make_quiz')
    const summarizeTool = tools.find((entry) => entry.name === 'summarize_notes')
    expect(quizTool).toBeDefined()
    expect(summarizeTool).toBeDefined()

    const quiz = quizTool!.handler({ topic: 'algebra', num_questions: 2 }) as {
      questions: unknown[]
    }
    expect(quiz.questions).toHaveLength(2)

    const summary = String(summarizeTool!.handler({
      notes: 'Plants use sunlight. Roots absorb water.',
    }))
    const bullets = summary.split('\n')
    expect(bullets.length).toBeGreaterThanOrEqual(3)
    expect(bullets.length).toBeLessThanOrEqual(7)
    expect(bullets.every((bullet) => bullet.startsWith('- '))).toBe(true)
    expect(bullets.every((bullet) => (bullet.match(/[.!?](?:\s|$)/g) ?? []).length === 1)).toBe(true)
  })
})
