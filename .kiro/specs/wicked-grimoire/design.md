# Design Document

## Overview

Wicked Grimoire is a monorepo-based platform that lets a non-developer configure a fully themed, streaming AI chat assistant by writing a single `.spell.md` file. The platform ships two independent Next.js apps — **shop-helper** and **study-helper** — both powered by a single shared **skeleton** engine.

The skeleton handles spell parsing and validation, AI provider abstraction, streaming chat orchestration, tool calling, and all themed UI components. Each app contributes only its spell file and its concrete tool handler implementations. This separation means any new assistant can be added by creating a new Next.js app that imports from skeleton — no changes to the engine required.

**Key design goals:**
- Zero cost for end users (Gemini free tier, Groq free tier, BYO key, Demo Mode fallback)
- Non-developers can configure assistants without touching code
- Streaming responses feel alive — tokens appear as they arrive
- Full spellbook aesthetic with atmospheric animations that never sacrifice usability
- Property-based testing guarantees the spell parser handles all inputs correctly

---

## Architecture

### Monorepo Layout

```
/
├── package.json              # root — npm workspaces: ["skeleton", "apps/*"]
├── skeleton/                 # shared engine (TypeScript library)
│   ├── package.json
│   ├── tsconfig.json
│   ├── src/
│   │   ├── index.ts          # re-exports all public symbols
│   │   ├── parser/           # Spell_Parser + Spell_Schema
│   │   ├── providers/        # AIProvider interface + all implementations
│   │   ├── runner/           # Chat_Runner
│   │   ├── registry/         # Tool_Registry
│   │   └── ui/               # themed React components + animation effects
│   └── dist/                 # compiled output (main field points here)
├── apps/
│   ├── shop-helper/
│   │   ├── package.json      # depends on "skeleton": "*"
│   │   ├── spells/shop.spell.md
│   │   ├── data/
│   │   │   ├── inventory.json
│   │   │   └── sales.json
│   │   ├── tools/            # log_sale, check_stock, draft_customer_reply
│   │   └── app/              # Next.js App Router pages + API routes
│   └── study-helper/
│       ├── package.json      # depends on "skeleton": "*"
│       ├── spells/study.spell.md
│       ├── tools/            # explain_topic, make_quiz, summarize_notes
│       └── app/              # Next.js App Router pages + API routes
└── .kiro/
    ├── hooks/                # spell validation + dev hooks
    └── specs/wicked-grimoire/
```

### Dependency Rules

- `skeleton` has zero dependency on either app.
- Apps may only import from `skeleton` and their own files. Cross-app imports are forbidden.
- The `skeleton` package is resolved via npm workspaces using the `"skeleton": "*"` version specifier — no TypeScript path aliases needed.

### Request Flow

```mermaid
sequenceDiagram
    participant U as User (Browser)
    participant RB as RuneBar
    participant CC as ConjuringChamber
    participant API as /api/chat (Server)
    participant CR as ChatRunner
    participant P as AIProvider
    participant TR as ToolRegistry

    U->>RB: types message, clicks "Cast Spell"
    RB->>API: POST /api/chat { spell, messages, providerConfig }
    API->>CR: stream(spell, messages, provider)
    CR->>P: generate(spell, messages)
    P-->>CR: token stream
    alt tool call in stream
        CR->>TR: execute(toolName, args)
        TR-->>CR: tool result
        CR->>P: generate(spell, messages + tool result)
        P-->>CR: continued token stream
    end
    CR-->>API: token stream
    API-->>RB: SSE chunks
    RB-->>CC: append tokens (ink-writing effect)
```

### Why SSE, Not WebSockets

Server-Sent Events (SSE) over a single HTTP POST is simpler to deploy on serverless platforms (Vercel Edge functions), requires no persistent TCP connection upgrade, and naturally models the one-directional server-to-client token stream. WebSockets would add bidirectional complexity that this use case does not need.

### Why No Database

The requirements explicitly forbid a database. Shop data (inventory, sales) is small enough to live in flat JSON files under `/apps/shop-helper/data/`. State that must survive a page reload (settings) is not required by the spec; all provider keys are ephemeral. This keeps the deployment friction-free.

---

## Components and Interfaces

### Component Tree

Both apps share the same component tree structure, differing only in which spell and tools they mount.

```
<SpellbookLayout>          ← open-book wrapper, fog + ember canvas background
  <GrimoireEditor />       ← live spell textarea + Cast Spell button + error region
  <ConjuringChamber>       ← message history list
    <Message />            ← per-message bubble with ink-writing effect
    <GhostOrb />           ← pulsing orb shown while provider is generating
  </ConjuringChamber>
  <RuneBar />              ← text input + Cast Spell button, RuneCircle overlay
  <PotionShelf />          ← provider selector, key status, BYO key input
</SpellbookLayout>
```

### Skeleton Public Exports (`skeleton/src/index.ts`)

```typescript
// Parser
export { parseSpell } from './parser/parseSpell'
export { SpellSchema }  from './parser/SpellSchema'
export type { Spell, SpellError } from './parser/types'

// Providers
export type { AIProvider, Message, ProviderConfig } from './providers/types'
export { createProvider } from './providers/createProvider'

// Runner
export { ChatRunner } from './runner/ChatRunner'

// Registry
export { ToolRegistry } from './registry/ToolRegistry'
export type { ToolDefinition } from './registry/types'

// UI Components
export { SpellbookLayout } from './ui/SpellbookLayout'
export { GrimoireEditor }  from './ui/GrimoireEditor'
export { ConjuringChamber } from './ui/ConjuringChamber'
export { RuneBar }          from './ui/RuneBar'
export { PotionShelf }      from './ui/PotionShelf'
export { GhostOrb }         from './ui/GhostOrb'
export { RuneCircle }       from './ui/RuneCircle'
```

### Provider and Tool Request Flow

The provider key never crosses an unnecessary trust boundary:

- Gemini and Groq run through the app's server-side `/api/chat` route. The route reads provider credentials from environment variables; the browser sends only the selected provider type, spell, and chat messages.
- BYO Key and Demo Mode run in the browser. The BYO key remains in component memory and is sent only to the selected provider's API, never to an app route, browser storage, logs, or analytics.
- `ChatRunner` and the provider interface remain shared. App-owned tool handlers execute in the app environment; a browser runner invokes them through a same-origin tool endpoint that receives tool arguments but never the BYO key.

Server-backed `/api/chat` responses use `text/event-stream` and emit token events followed by a done event. Errors are explicit stream events; tool protocol data is not rendered as user-facing text.

### Tool Calling Protocol

Keep the public provider contract `generate(spell, messages): AsyncIterable<string>`. `ChatRunner` adds the registered tool names, descriptions, argument schemas, and a strict JSON call format to the system prompt. It buffers a candidate tool-call response, validates the requested name and arguments against the registry, executes the matching handler, adds the result to history, and asks the provider to continue. Ordinary response text streams immediately; malformed or unknown tool calls become visible, specific errors and are never executed.

### Kiro Hooks

```
.kiro/hooks/validate-spell-on-save.json   ← PostFileSave on *.spell.md → runs the parseSpell CLI
.kiro/hooks/lint-and-test-on-save.json    ← PostFileSave on source files → runs checks and repairs failures
```

---

## Data Models

### Spell

```typescript
interface Spell {
  name: string;
  persona: string;
  languages: string[];          // non-empty
  tone: string;
  tools: string[];              // may be empty
  starter_questions: string[];  // may be empty
  version?: string;
  demoReplies: string[];        // empty array when absent in front-matter
  body: string;                 // raw Markdown body, whitespace preserved
}
```

### SpellError

```typescript
interface SpellError {
  kind: 'SpellError';
  message: string;              // human-readable, names the offending field
}
```

The parser returns `Spell | SpellError`. It never throws. Callers discriminate on `'kind' in result`.

### Message

```typescript
interface Message {
  role: 'user' | 'assistant' | 'tool';
  content: string;
}
```

### AIProvider Interface

```typescript
interface AIProvider {
  generate(spell: Spell, messages: Message[]): AsyncIterable<string>;
}
```

If `generate` cannot produce output, the implementation throws — it never yields an empty stream silently.

### ProviderConfig (Discriminated Union)

```typescript
type ProviderConfig =
  | { type: 'gemini' }
  | { type: 'groq' }
  | { type: 'byo'; apiKey: string }
  | { type: 'demo' };
```

`createProvider(config: ProviderConfig): AIProvider` reads environment variables for `gemini` and `groq` types at instantiation time and throws immediately if the required key is absent.

### ToolDefinition

```typescript
interface ToolDefinition<TArgs = Record<string, unknown>> {
  name: string;
  description: string;
  parameters: JSONSchema7;      // JSON Schema for args — passed to provider
  handler: (args: TArgs) => unknown | Promise<unknown>;
}
```

### ToolRegistry

```typescript
class ToolRegistry {
  register(tool: ToolDefinition): void;
  get(name: string): ToolDefinition | undefined;
  getAll(): ToolDefinition[];
  getSchemas(): { name: string; description: string; parameters: JSONSchema7 }[];
}
```

`ChatRunner` calls `getSchemas()` to add tool instructions to its system prompt, and `get(name)` to validate and execute a returned tool call.

### Shop-Helper Data Files

```typescript
// data/inventory.json
type Inventory = Record<string, number>;  // { "item name": stockCount }

// data/sales.json
interface SaleRecord {
  item: string;
  quantity: number;
  price: number;
  timestamp: string;            // ISO 8601
}
type Sales = SaleRecord[];
```

### React Context Shape

```typescript
interface GrimoireState {
  spell: Spell | null;
  spellText: string;
  provider: AIProvider;
  providerConfig: ProviderConfig;
  messages: Message[];
  isGenerating: boolean;
  demoFallbackActive: boolean;
}
```

BYO key is held only in volatile browser component state and passed only to the BYO provider for direct requests to the selected AI provider. It is never sent to an app API route, persisted, logged, or included in analytics.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Valid spell round-trip fidelity

*For any* valid `Spell` object (with or without `demoReplies`), serializing it to YAML+Markdown and parsing the result SHALL produce a `Spell` object where every field value is deeply equal to the original — including `demoReplies`.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5, 3.1**

### Property 2: Double round-trip stability

*For any* valid `Spell` object, the result of two consecutive parse → serialize → parse cycles SHALL be deeply equal to the result of a single parse cycle (idempotence of serialization).

**Validates: Requirements 3.3**

### Property 3: Missing required field always errors

*For any* valid `Spell` object with any single required field removed or set to `null`, the parser SHALL return a `SpellError` with a non-empty `message` and SHALL NOT return a `Spell`.

**Validates: Requirements 2.6, 3.2**

### Property 4: Type mismatch always errors

*For any* YAML string with syntactically valid front-matter whose field values do not conform to the Spell schema types (e.g. `languages` is a string instead of an array), the parser SHALL return a `SpellError` with a non-empty `message` and SHALL NOT return a `Spell`.

**Validates: Requirements 2.7, 2.8, 3.5**

### Property 5: No front-matter delimiters always errors

*For any* string that contains no YAML front-matter block delimited by `---` markers, the parser SHALL return a `SpellError` with a non-empty `message` and SHALL NOT return a `Spell`.

**Validates: Requirements 2.9, 3.4**

---

## Error Handling

### Parser Errors

`parseSpell(input: string): Spell | SpellError` wraps all `gray-matter` and `zod` calls in a try/catch. Every failure path returns a `SpellError` with a human-readable message that names the offending field or describes the parse failure. The function never throws.

### Provider Errors

When any provider's `generate` throws, `ChatRunner` catches the error, instantiates `DemoProvider`, re-issues the request, and emits an inline error notice as a specially-typed message token (`[ERROR_NOTICE] <text>`). The client renders this notice inline in the message, visually distinct from normal text. `GrimoireState.demoFallbackActive` is set to `true` for the session.

### Streaming Timeout

`ChatRunner` starts a 30-second timeout when a streaming response begins. If no token arrives before the deadline, it cancels the async iterable, emits a timeout error notice, and resolves the stream. The `GhostOrb` is hidden by the calling component on the first token or on stream end, whichever comes first.

### Tool Execution Errors

If a tool handler throws, `ChatRunner` catches it and appends a tool result message with an error description, then continues the conversation. The error is surfaced in the AI's next response rather than crashing the stream.

### UI Error States

- Spell parse failure: error message rendered adjacent to the `GrimoireEditor` textarea; `ConjuringChamber` is not cleared.
- BYO key empty submit: `PotionShelf` shows inline error; active provider unchanged.
- Provider fallback: `PotionShelf` switches display to Demo Mode and shows a dismissible 5-second notification.
- Streaming mid-error: partial tokens already rendered remain; an inline error notice is appended.

### Hook Errors

The spell-save hook reports parser execution failures instead of claiming validation passed. The source-save hook reports the failing command output and any blocker if it cannot repair and rerun lint or tests. Neither hook hides a failed check behind a success-shaped result.

---

## Testing Strategy

### Property-Based Tests (fast-check + vitest)

The spell parser is the primary target for property-based testing because its correctness properties are universal: they must hold for all possible valid or invalid inputs, not just a handful of examples.

**Test configuration:** minimum 100 iterations per property test.

**Tag format:** `// Feature: wicked-grimoire, Property N: <property_text>`

| Property | Test description | fast-check arbitraries |
|---|---|---|
| Property 1 | Valid spell round-trip fidelity | `fc.record` with constrained string/array fields; with and without `demoReplies` |
| Property 2 | Double round-trip stability | Same arbitrary, two parse→serialize→parse cycles |
| Property 3 | Missing required field always errors | Derive from valid spell, remove one required key |
| Property 4 | Type mismatch always errors | Generate valid spell, corrupt one field type |
| Property 5 | No front-matter delimiters always errors | `fc.string()` filtered to exclude `---` |

### Unit Tests (vitest)

- **Parser**: specific examples — valid spell, missing field, wrong type, invalid YAML, absent `demoReplies` defaults to `[]`
- **Providers**: mock `generate` calls, verify system prompt construction, verify Demo round-robin, verify hardcoded fallback when `demoReplies` is empty, verify factory throws on unknown type
- **ChatRunner**: mock provider, verify system prompt prepended, verify tool loop executes and re-requests, verify 30-second timeout emits error notice, verify fallback to Demo on provider error
- **Tool handlers**: unit test each handler function in isolation using fixture data files
- **ToolRegistry**: register, get, getAll, getSchemas

### Integration Tests

- API route `/api/chat` with mock provider: verify SSE stream format, verify tool call round-trip, verify timeout event
- Shop-helper tools against fixture JSON files: `log_sale` appends correctly, `check_stock` returns 0 for unknown items, `draft_customer_reply` detects Pidgin markers

### What Is Not Tested

- Live AI provider calls (Gemini, Groq) — mocked in all test environments
- UI rendering and animation — not in initial pass per tech steering
- Vercel deployment configuration — smoke test only

### Test Runner Configuration

```jsonc
// vitest.config.ts (skeleton)
{
  "test": {
    "environment": "node",
    "coverage": { "provider": "v8" }
  }
}
```

Each property test references its design document property in a comment directly above the test:

```typescript
// Feature: wicked-grimoire, Property 1: Valid spell round-trip fidelity
it.prop([validSpellArbitrary])('round-trip', spell => { ... })
```
