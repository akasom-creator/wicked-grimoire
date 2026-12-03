# Tech Steering — Wicked Grimoire

## Stack

| Layer | Choice |
|---|---|
| Language | TypeScript (strict mode) |
| Framework | Next.js App Router |
| Styling | Tailwind CSS |
| Animation | Framer Motion |
| Spell parsing | gray-matter + zod |
| Testing | vitest + fast-check |
| Monorepo | npm workspaces |

## Hard Constraints

- **No database.** State lives in JSON files or in-memory structures only.
- **No paid services.** Every integration must have a free tier or be fully local.
- **Never hardcode API keys.** Keys come from environment variables or ephemeral browser memory only. Never log them.

## Provider Interface

All AI providers implement one interface:

```ts
interface AIProvider {
  generate(spell: Spell, messages: Message[]): AsyncIterable<string>
}
```

Implementations: `gemini`, `groq`, `byoKey`, `demo`.

The chat runner calls only this interface and never imports a provider directly — dependency inversion keeps providers swappable.

## Monorepo Layout

```
/skeleton          — reusable engine (parser, providers, runner, UI components)
/apps/shop-helper  — Next.js app for traders
/apps/study-helper — Next.js app for students
```

Apps may only import from `/skeleton`. Cross-app imports are forbidden.

## Testing Strategy

- **Spell parser**: property-based tests with fast-check (valid spell always parses, malformed spell always errors with a clear message, round-trip parse→serialize→parse is stable)
- **Providers**: unit tests with mocks (no live API calls in CI)
- **UI components**: not required in the initial pass; add if time permits

## Performance Budget

- First Contentful Paint < 2 s on a 3G connection
- Animations must never block the main thread or degrade to <30 fps on mid-range hardware
- Respect `prefers-reduced-motion` — disable all decorative animations when set
