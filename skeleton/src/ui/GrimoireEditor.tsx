import type { FormEvent } from 'react'
import { RuneCircle } from './RuneCircle'

interface GrimoireEditorProps {
  spellText: string
  error: string
  isCasting: boolean
  onSpellTextChange: (value: string) => void
  onCast: (event: FormEvent<HTMLFormElement>) => void
}

export function GrimoireEditor({
  spellText,
  error,
  isCasting,
  onSpellTextChange,
  onCast,
}: GrimoireEditorProps) {
  return (
    <section className="wg-card wg-editor" aria-labelledby="spell-editor-heading">
      <div className="wg-section-heading">
        <p className="wg-eyebrow">01 / Configure</p>
        <h2 id="spell-editor-heading">Grimoire Editor</h2>
        <p>Edit the spell to change your assistant’s knowledge and voice.</p>
      </div>
      <form className="wg-form" onSubmit={onCast}>
        <label htmlFor="spell-source">Spell source</label>
        <textarea
          id="spell-source"
          className="wg-spell-source"
          value={spellText}
          onChange={(event) => onSpellTextChange(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'spell-error' : 'spell-help'}
          rows={18}
          spellCheck={false}
        />
        {error
          ? <p className="wg-error" id="spell-error" role="alert">{error}</p>
          : <p className="wg-help" id="spell-help">Markdown with a YAML header; cast to apply valid changes.</p>}
        <RuneCircle active={isCasting}>
          <button className="wg-button wg-button-primary" type="submit">
            Cast Spell
          </button>
        </RuneCircle>
      </form>
    </section>
  )
}
