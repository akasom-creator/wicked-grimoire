'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { parseSpell } from '../parser/parseSpell'
import type { Spell } from '../parser/types'
import { ByoKeyProvider } from '../providers/ByoKeyProvider'
import { DemoProvider } from '../providers/DemoProvider'
import type { Message } from '../providers/types'
import { ToolRegistry } from '../registry/ToolRegistry'
import type { JSONSchema7 } from '../registry/types'
import { ChatRunner } from '../runner/ChatRunner'
import { ConjuringChamber } from './ConjuringChamber'
import { GrimoireEditor } from './GrimoireEditor'
import { SpellbookLayout } from './SpellbookLayout'

export interface AssistantToolConfig {
  name: string
  description: string
  parameters: JSONSchema7
  demoResult: unknown
}

export interface AssistantWorkspaceProps {
  appName: string
  description: string
  initialSpellText: string
  tools: AssistantToolConfig[]
  geminiAvailable: boolean
  groqAvailable: boolean
  chatEndpoint: string
  toolEndpoint: string
}

type ProviderChoice = 'gemini' | 'groq' | 'byo' | 'demo'
type ChatMessage = Message & { role: 'user' | 'assistant' }

function isSpell(value: Spell | { kind: 'SpellError' }): value is Spell {
  return !('kind' in value)
}

function makeToolRegistry(
  tools: AssistantToolConfig[],
  provider: ProviderChoice,
  endpoint: string,
  spellText: string,
): ToolRegistry {
  const registry = new ToolRegistry()
  for (const tool of tools) {
    registry.register({
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
      handler: async (args) => {
        if (provider === 'demo') return tool.demoResult
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: tool.name, args, spellText }),
        })
        if (!response.ok) {
          throw new Error(`The ${tool.name} tool could not complete its request.`)
        }
        const result = await response.json() as { result: unknown }
        return result.result
      },
    })
  }
  return registry
}

async function consumeEventStream(
  response: Response,
  onToken: (token: string) => void,
): Promise<void> {
  if (!response.body) throw new Error('The assistant response stream is unavailable.')

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let finished = false

  const consumeFrame = (frame: string) => {
    const data = frame
      .split(/\r?\n/)
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice('data:'.length).trim())
      .join('\n')
    if (!data) return

    const event = JSON.parse(data) as {
      type?: string
      token?: string
      message?: string
    }
    if (event.type === 'token' && typeof event.token === 'string') {
      onToken(event.token)
    } else if (event.type === 'error') {
      throw new Error(event.message || 'The assistant could not complete this response.')
    }
  }

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) {
        finished = true
        break
      }

      buffer += decoder.decode(value, { stream: true })
      let boundary = buffer.match(/\r?\n\r?\n/)
      while (boundary && boundary.index !== undefined) {
        const frame = buffer.slice(0, boundary.index)
        buffer = buffer.slice(boundary.index + boundary[0].length)
        consumeFrame(frame)
        boundary = buffer.match(/\r?\n\r?\n/)
      }
    }

    buffer += decoder.decode()
    if (buffer.trim()) consumeFrame(buffer)
  } finally {
    try {
      if (!finished) await reader.cancel()
    } finally {
      reader.releaseLock()
    }
  }
}

export function AssistantWorkspace({
  appName,
  description,
  initialSpellText,
  tools,
  geminiAvailable,
  groqAvailable,
  chatEndpoint,
  toolEndpoint,
}: AssistantWorkspaceProps) {
  const initialSpell = parseSpell(initialSpellText)
  const [spellText, setSpellText] = useState(initialSpellText)
  const [spell, setSpell] = useState<Spell | null>(isSpell(initialSpell) ? initialSpell : null)
  const [spellError, setSpellError] = useState(isSpell(initialSpell) ? '' : initialSpell.message)
  const defaultProvider: ProviderChoice = geminiAvailable
    ? 'gemini'
    : groqAvailable
      ? 'groq'
      : 'demo'
  const [provider, setProvider] = useState<ProviderChoice>(defaultProvider)
  const [providerChoice, setProviderChoice] = useState<ProviderChoice>(defaultProvider)
  const [apiKey, setApiKey] = useState('')
  const [keyError, setKeyError] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [isCasting, setIsCasting] = useState(false)
  const castTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (castTimer.current) clearTimeout(castTimer.current)
  }, [])

  const castSpell = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsCasting(true)
    if (castTimer.current) clearTimeout(castTimer.current)
    castTimer.current = setTimeout(() => setIsCasting(false), 1000)
    const result = parseSpell(spellText)
    if (!isSpell(result)) {
      setSpellError(result.message)
      return
    }
    setSpell(result)
    setSpellError('')
    setMessages([])
  }

  const submitKey = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!apiKey.trim()) {
      setKeyError('A key is required before using BYO Key.')
      return
    }
    setKeyError('')
    setProvider('byo')
    setProviderChoice('byo')
  }

  const runLocal = async (
    activeSpell: Spell,
    history: ChatMessage[],
    activeProvider: 'demo' | 'byo',
    partialText: string,
  ) => {
    const aiProvider = activeProvider === 'demo'
      ? new DemoProvider()
      : new ByoKeyProvider(apiKey)
    const registry = makeToolRegistry(
      tools,
      activeProvider,
      toolEndpoint,
      spellText,
    )
    const runner = new ChatRunner(activeSpell, history, aiProvider, registry)
    let responseText = partialText

    for await (const token of runner.stream()) {
      responseText += token
      setMessages([...history, { role: 'assistant', content: responseText }])
    }

    if (runner.demoFallbackActive) {
      setProvider('demo')
      setProviderChoice('demo')
      setApiKey('')
    }
    return responseText
  }

  const castMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const text = draft.trim()
    if (!text || !spell || isSending) return

    const history: ChatMessage[] = [...messages, { role: 'user', content: text }]
    setMessages(history)
    setDraft('')
    setIsSending(true)

    try {
      if (provider === 'demo' || provider === 'byo') {
        const content = await runLocal(spell, history, provider, '')
        if (!content) throw new Error('The assistant returned an empty reply.')
        return
      }

      const providerAvailable = provider === 'gemini' ? geminiAvailable : groqAvailable
      if (!providerAvailable) {
        setProvider('demo')
        setProviderChoice('demo')
        const fallbackNotice = '[[ERROR_NOTICE]] No key is configured. Demo Mode is active.'
        setMessages([...history, { role: 'assistant', content: fallbackNotice }])
        await runLocal(spell, history, 'demo', `${fallbackNotice}\n`)
        return
      }

      const response = await fetch(chatEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ spellText, messages: history, provider }),
      })
      if (!response.ok) {
        throw new Error('The selected provider is unavailable.')
      }

      let responseText = ''
      await consumeEventStream(response, (token) => {
        responseText += token
        setMessages([...history, { role: 'assistant', content: responseText }])
      })
      if (!responseText) throw new Error('The assistant returned an empty reply.')
      if (responseText.includes('[[ERROR_NOTICE]]')) {
        setProvider('demo')
        setProviderChoice('demo')
        setApiKey('')
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'The provider could not complete the request.'
      const fallbackNotice = `[[ERROR_NOTICE]] ${reason} Demo Mode is active.`
      setProvider('demo')
      setProviderChoice('demo')
      setApiKey('')
      setMessages((current) => {
        const partial = current.at(-1)?.role === 'assistant' ? current.at(-1)?.content ?? '' : ''
        return [...history, { role: 'assistant', content: `${partial}${fallbackNotice}\n` }]
      })
      await runLocal(spell, history, 'demo', `${fallbackNotice}\n`)
    } finally {
      setIsSending(false)
    }
  }

  const selectProvider = (choice: ProviderChoice) => {
    setProviderChoice(choice)
    setKeyError('')
    if (choice !== 'byo') {
      setProvider(choice)
      setApiKey('')
    }
  }

  return (
    <SpellbookLayout appName={appName} description={description}>
      <section className="wg-settings" aria-label="Assistant settings">
        <div className="wg-provider-form">
          <label htmlFor="provider-choice">Provider
            <select
              id="provider-choice"
              value={providerChoice}
              onChange={(event) => selectProvider(event.target.value as ProviderChoice)}
            >
              <option value="gemini">Gemini {geminiAvailable ? '(key available)' : '(key missing)'}</option>
              <option value="groq">Groq {groqAvailable ? '(key available)' : '(key missing)'}</option>
              <option value="byo">Paste your own key</option>
              <option value="demo">Demo Mode (offline)</option>
            </select>
          </label>
        </div>
        {providerChoice === 'byo' && (
          <form className="wg-key-form" onSubmit={submitKey}>
            <label htmlFor="byo-key">Gemini API key
              <input
                id="byo-key"
                type="password"
                value={apiKey}
                autoComplete="off"
                aria-describedby={keyError ? 'key-error' : 'key-help'}
                onChange={(event) => setApiKey(event.target.value)}
              />
            </label>
            <button className="wg-button wg-button-quiet" type="submit">Use Key</button>
            {keyError && <p className="wg-error" id="key-error" role="alert">{keyError}</p>}
            <p className="wg-provider-note" id="key-help">Held in this tab only; never saved or sent to the app server.</p>
          </form>
        )}
        <p className="wg-provider-note">Active provider: {provider === 'byo' ? 'BYO Key' : provider === 'demo' ? 'Demo Mode' : provider}</p>
      </section>
      <div className="wg-workspace">
        <GrimoireEditor
          spellText={spellText}
          error={spellError}
          isCasting={isCasting}
          onSpellTextChange={setSpellText}
          onCast={castSpell}
        />
        <ConjuringChamber
          appName={appName}
          messages={messages}
          starterQuestions={spell?.starter_questions ?? []}
          draft={draft}
          isSending={isSending}
          onDraftChange={setDraft}
          onSubmit={castMessage}
          onStarterQuestion={setDraft}
        />
      </div>
    </SpellbookLayout>
  )
}
