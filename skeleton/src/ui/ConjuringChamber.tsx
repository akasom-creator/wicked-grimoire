import type { FormEvent } from 'react'
import { GhostOrb } from './GhostOrb'

interface ConjuringMessage {
  role: 'user' | 'assistant'
  content: string
}

interface ConjuringChamberProps {
  appName: string
  messages: ConjuringMessage[]
  starterQuestions: string[]
  draft: string
  isSending: boolean
  onDraftChange: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onStarterQuestion: (value: string) => void
}

export function ConjuringChamber({
  appName,
  messages,
  starterQuestions,
  draft,
  isSending,
  onDraftChange,
  onSubmit,
  onStarterQuestion,
}: ConjuringChamberProps) {
  return (
    <section className="wg-card wg-chat" aria-labelledby="chat-heading">
      <div className="wg-section-heading">
        <p className="wg-eyebrow">02 / Converse</p>
        <h2 id="chat-heading">Conjuring Chamber</h2>
        <p>Ask a question or choose a prompt to begin.</p>
      </div>
      {starterQuestions.length > 0 && (
        <div className="wg-starters" aria-label="Suggested questions">
          {starterQuestions.map((question) => (
            <button
              className="wg-button wg-button-quiet"
              key={question}
              type="button"
              onClick={() => onStarterQuestion(question)}
            >
              {question}
            </button>
          ))}
        </div>
      )}
      <ol className="wg-messages" role="log" aria-label={`${appName} conversation`} aria-live="off">
        {messages.map((message, index) => {
          const isNotice = message.content.includes('[[ERROR_NOTICE]]')
          const content = message.content.replaceAll('[[ERROR_NOTICE]] ', '')
          return (
            <li
              className={`wg-message ${message.role === 'user' ? 'wg-message-user' : 'wg-message-assistant'}${isNotice ? ' wg-message-notice' : ''}`}
              key={`${index}-${message.role}`}
            >
              <span className="wg-message-label">{message.role === 'user' ? 'You' : appName}</span>
              <p className={message.role === 'assistant' ? 'wg-ink-reply' : undefined}>{content}</p>
            </li>
          )
        })}
      </ol>
      <div className="wg-thinking" aria-live="polite">
        {isSending && (
          <>
            <GhostOrb />
            <span role="status">The assistant is thinking…</span>
          </>
        )}
      </div>
      <form className="wg-form wg-chat-form" onSubmit={onSubmit}>
        <label htmlFor="chat-message">Your message</label>
        <textarea
          id="chat-message"
          value={draft}
          onChange={(event) => onDraftChange(event.target.value)}
          rows={3}
          maxLength={4000}
          placeholder="Write your question…"
        />
        <div className="wg-chat-actions">
          <span className="wg-help">Enter a question. Your spell guides the reply.</span>
          <button className="wg-button wg-button-primary" type="submit" disabled={isSending || !draft.trim()}>
            Summon Assistant
          </button>
        </div>
      </form>
    </section>
  )
}
