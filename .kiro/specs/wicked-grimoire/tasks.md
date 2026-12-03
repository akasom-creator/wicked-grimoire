# Wicked Grimoire — Implementation Tasks

## Work Order

Repository setup and steering are verified first, then requirements/design/tasks are finalized. Only after this checklist has been reviewed should implementation begin. The reusable engine and offline Demo Mode are the first functional deliverable; decorative animation is deliberately last.

The repository already contains an uncommitted scaffold, including parser/provider/UI source files and both app shells. Treat those files as existing project state: inspect and validate them before editing, preserve unrelated work, and implement or correct only what the requirements need.

## Phase 1 — Repository Setup and Steering

- [x] 1. Verify the npm workspace root lists `skeleton`, `apps/shop-helper`, and `apps/study-helper`.
- [x] 2. Verify Git is initialized, the root MIT `LICENSE` exists, and `.env.local` is ignored.
- [x] 3. Verify `.gitignore` does not ignore `/.kiro` or any `.kiro` subfolder.
- [x] 4. Create/verify `.kiro/steering/product.md`, `tech.md`, and `design.md` against the requested product, stack, security, and visual direction.
- [x] 5. Add workspace Kiro hooks for spell validation and source-save lint/test repair.

## Phase 2 — Requirements and Design Spec

- [x] 6. Define acceptance criteria for spell parsing, providers, streaming/tool use, both apps, UI, hooks, and README in `requirements.md`.
- [x] 7. Document package boundaries, provider/key boundaries, streaming/tool protocol, data models, error handling, and tests in `design.md`.
- [x] 8. Publish this dependency-ordered task list before implementation.

## Phase 3 — Core Engine and Demo Mode

- [x] 9. Audit the existing workspace scripts, TypeScript configs, and engine exports; ensure root install/build/test/lint commands are usable.
- [x] 10. Verify or complete the spell schema, parser, serializer, and friendly field-specific errors.
  - Cover missing fields, wrong types, malformed YAML, absent front matter, and preserved Markdown body.
  - Add unit tests and fast-check properties for valid parsing, malformed-input errors, and parse/serialize/parse stability.
- [x] 11. Verify or complete the provider interface and Demo provider.
  - Demo runs without credentials, uses spell-scripted replies, and has a clear no-demo-content response.
  - Add focused provider tests; demonstrate a chat in Demo Mode before using any network provider.
- [x] 12. Verify or complete the tool registry and schema validation.
  - Register, look up, enumerate, and safely dispatch declared tools.
  - Add unit tests for successful, missing, and invalid tool calls.
- [x] 13. Implement or correct `ChatRunner`.
  - Stream provider output and compose the system prompt from persona, spell body, and tone.
  - Handle tool calls through the registry, maintain the conversation, enforce the response timeout, and surface partial-stream failures.
  - Fall back to Demo Mode when a provider is missing or fails, with a visible notice.
  - Add unit tests for streaming, tool round-trips, timeout, and fallback.

## Phase 4 — Provider Settings and App Tools

- [x] 14. Verify or complete Gemini, Groq, and BYO-key providers and the provider factory.
  - Read Gemini/Groq keys only from environment variables and fail explicitly when absent.
  - Keep BYO keys in volatile browser memory and send them only to the chosen provider; never persist or log them.
  - Use mocked provider tests; do not make live API calls in tests.
- [x] 15. Implement shop-helper spell, product/stock JSON fixtures, and its three tools (`log_sale`, `check_stock`, `draft_customer_reply`).
- [x] 16. Implement study-helper spell and its three tools (`explain_topic`, `make_quiz`, `summarize_notes`) with the specified output constraints.
- [x] 17. Wire up both apps to the shared engine, provider settings, spell loading/editing, and their app-specific tools.
  - Add app API routes for environment-key providers and tool operations.
  - Ensure Demo Mode requires no network request or API key.
  - Verify each app differs only by its spell, tools, and app-specific copy.
- [x] 18. Add focused tests for shop and study tool handlers and API integration.

## Phase 5 — Functional Shared UI

- [x] 19. Complete the responsive spellbook, editor, chat, input, and provider-settings components with accessible labels and clear error/loading states.
- [x] 20. Implement live spell casting: valid edits update the active assistant and clear its old chat; invalid edits show nearby validation errors and preserve chat.
- [x] 21. Verify keyboard use, mobile layout from 320 px, and touch targets of at least 44 × 44 CSS px.
- [x] 22. Build and manually smoke-test both apps in Demo Mode before adding decorative effects.

## Phase 6 — Haunted UI Polish

- [x] 23. Add the blood-red/bone-white/gold theme and readable gothic display typography.
- [x] 24. Add subtle fog, sparse embers, candle flicker, rune-circle effects, ink-writing responses, and the thinking ghost orb; defer opening-book animation as requested.
- [ ] 25. Add optional sound, off by default; respect `prefers-reduced-motion` and ensure effects never block input or degrade interaction performance.

## Phase 7 — Hooks, Documentation, and Verification

- [x] 26. Add the cross-platform `npm run validate:spell -- --file <path>` CLI backed by `parseSpell`, then verify the spell-save hook reports the spell name or exact validation failure.
- [x] 27. Verify the source-save hook runs lint/tests, repairs failures, reruns checks, and reports any blocker honestly.
- [x] 28. Write `README.md`: install/run steps, free Gemini key instructions, annotated spell example, both app commands, Vercel deployment notes, and MIT license link.
- [x] 29. Run focused tests, then all workspace tests, lint, and production builds; resolve failures and verify Demo Mode still works without keys.

## Dependency Order

Tasks 9–13 establish the key-free engine. Tasks 14–18 depend on that engine. Tasks 19–22 depend on app integration and must pass before tasks 23–25 add animation. Hook validation in task 26 depends on the parser; documentation and final checks follow the completed feature set.
