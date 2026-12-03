import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const providerState = vi.hoisted(() => ({
  calls: 0,
  reply: 'Mocked shop assistant reply.',
}))

vi.mock('skeleton', async (importOriginal) => {
  const actual = await importOriginal<typeof import('skeleton')>()
  return {
    ...actual,
    createProvider: () => ({
      async *generate() {
        providerState.calls += 1
        yield providerState.reply
      },
    }),
  }
})

import { POST as chatPost } from './route'
import { POST as toolPost } from '../tools/route'

const spellText = readFileSync(join(process.cwd(), 'spells', 'shop.spell.md'), 'utf8')

afterEach(() => {
  providerState.calls = 0
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('shop helper API', () => {
  it('streams a mocked provider response without making an external API call', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const response = await chatPost(new Request('http://localhost/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        spellText,
        messages: [{ role: 'user', content: 'Check the rice stock.' }],
        provider: 'gemini',
      }),
    }))

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('text/event-stream')
    const events = await response.text()
    expect(events).toContain('"token":"Mocked shop assistant reply."')
    expect(events).toContain('"type":"done"')
    expect(providerState.calls).toBe(1)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects API-key fields rather than accepting a BYO key on the server route', async () => {
    const response = await chatPost(new Request('http://localhost/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        spellText,
        messages: [],
        provider: 'gemini',
        apiKey: 'must-not-reach-server',
      }),
    }))

    expect(response.status).toBe(400)
    expect(providerState.calls).toBe(0)
  })

  it('executes a declared stock tool through the app tool endpoint', async () => {
    const response = await toolPost(new Request('http://localhost/api/tools', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        spellText,
        name: 'check_stock',
        args: { item: 'Rice (1 kg)' },
      }),
    }))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      result: { item: 'Rice (1 kg)', count: 42 },
    })
  })

  it('rejects tool calls that the active spell does not declare', async () => {
    const noStockSpell = spellText.replace(/^  - check_stock\r?$/m, '')
    const response = await toolPost(new Request('http://localhost/api/tools', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        spellText: noStockSpell,
        name: 'check_stock',
        args: { item: 'Rice (1 kg)' },
      }),
    }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({
      error: 'Tool "check_stock" is not declared in this spell.',
    })
  })
})
