# Requirements Document

## Introduction

Wicked Grimoire is a monorepo-based platform that lets a non-developer write a single plain-text `.spell.md` file and instantly receive a fully themed, streaming AI chat assistant. The platform ships as two independent Next.js apps — **shop-helper** (for Nigerian traders) and **study-helper** (for students) — both powered by a single reusable **skeleton** engine. The skeleton handles spell parsing, AI provider abstraction, streaming chat, and tool calling, so each app differs only in its spell file and tool implementations.

This is the Kiroween 2026 Skeleton Crew hackathon entry. All features must be functional with zero cost to the end user.

---

## Glossary

- **Spell**: A `.spell.md` file containing a YAML front-matter header and a Markdown knowledge body that fully configures one AI assistant instance.
- **Spell_Parser**: The module that reads a Spell file, validates its schema with zod, and returns a structured `Spell` object or a `SpellError`.
- **Spell_Schema**: The zod schema defining all required and optional fields of a Spell's YAML front-matter.
- **Skeleton**: The shared engine package at `/skeleton` providing the Spell_Parser, provider interface, Chat_Runner, Tool_Registry, and themed UI components.
- **Chat_Runner**: The Skeleton module that orchestrates streaming AI responses by combining the active Spell, conversation history, and the selected AI_Provider.
- **AI_Provider**: Any implementation of the `generate(spell, messages)` interface that returns an async iterable of text tokens.
- **Demo_Mode**: An AI_Provider that returns scripted, spell-aware replies without calling any external API.
- **BYO_Key**: An AI_Provider that uses a key the user pastes into the browser; the key is held only in browser memory and is never persisted or logged.
- **Tool**: A named, typed function registered in the Tool_Registry that an AI_Provider may invoke on behalf of the assistant.
- **Tool_Registry**: The Skeleton module that maps tool names declared in a Spell to their concrete handler functions.
- **Grimoire_Editor**: The live spell-editing panel inside each app.
- **Conjuring_Chamber**: The streaming chat panel inside each app.
- **Rune_Bar**: The text input row containing the message field and the Cast Spell button.
- **Potion_Shelf**: The settings panel where users switch AI_Provider and manage keys.
- **Ghost_Orb**: The animated loading indicator displayed while the AI_Provider is generating a response.
- **Rune_Circle**: The animated ritual shown on the UI when the user triggers "Cast Spell" to reload the assistant.
- **Shop_Helper**: The Next.js app at `/apps/shop-helper` targeting Nigerian traders.
- **Study_Helper**: The Next.js app at `/apps/study-helper` targeting students.

---

## Requirements

### Requirement 1: Monorepo and Repository Setup

**User Story:** As a contributor, I want a well-structured monorepo with clear workspace boundaries, so that I can develop and test the skeleton and both apps independently.

#### Acceptance Criteria

1. THE Monorepo SHALL use npm workspaces with exactly three packages declared in the root `package.json` workspaces field: `skeleton`, `apps/shop-helper`, and `apps/study-helper`.
2. THE Monorepo SHALL have a git repository initialized at the root with an MIT `LICENSE` file containing a valid copyright year and author placeholder.
3. THE Monorepo SHALL have a `.gitignore` that includes `.env.local` as an ignored path and excludes `.kiro` and all paths matching `.kiro/**` from ignore rules (i.e., `.kiro` is not listed and not matched by any wildcard).
4. WHEN a contributor runs `npm install` from the monorepo root, THE Monorepo SHALL install all dependencies for all three workspaces and exit with code 0, requiring no additional commands.
5. THE Monorepo SHALL contain a root `package.json` `test` script that runs the `test` script in every workspace using `npm run test --workspaces --if-present`.
6. THE Skeleton package SHALL be a TypeScript library with a single `index.ts` entry point that re-exports every public symbol from the package, and a `package.json` `main` field pointing to the compiled output of that entry point.
7. WHEN `apps/shop-helper` or `apps/study-helper` imports from `skeleton`, THE Import_Resolver SHALL resolve the import to the `skeleton` workspace package declared as a `"*"` version specifier in the app's `package.json` dependencies, without any TypeScript path alias configuration.

---

### Requirement 2: Spell Format and Schema

**User Story:** As a non-developer user, I want to configure my AI assistant by writing a single text file, so that I do not need to change any code to create a new assistant.

#### Acceptance Criteria

1. THE Spell_Schema SHALL require the following YAML front-matter fields: `name` (string), `persona` (string), `languages` (non-empty array of strings), `tone` (string), `tools` (array of strings, may be empty), and `starter_questions` (array of strings, may be empty).
2. THE Spell_Schema SHALL accept an optional `version` field (string) in the YAML front-matter.
3. THE Spell_Schema SHALL accept an optional `demoReplies` field (array of strings, may be empty) in the YAML front-matter; WHEN present, THE Spell_Parser SHALL include it in the returned `Spell` object; WHEN absent, the `Spell` object SHALL treat `demoReplies` as an empty array.
4. THE Spell file body SHALL be parsed as Markdown and stored as a raw string preserving all whitespace and formatting.
5. WHEN a Spell file is valid, THE Spell_Parser SHALL return a structured `Spell` object containing all front-matter fields and a `body` field of type string holding the parsed Markdown text.
6. IF a required field is missing from the YAML front-matter, THEN THE Spell_Parser SHALL return a `SpellError` whose `message` names the specific missing field.
7. IF a field has the wrong type (for example `languages` is a string instead of an array), THEN THE Spell_Parser SHALL return a `SpellError` whose `message` names the field and describes the type mismatch.
8. IF any element of the `languages` array is not a string (for example an integer), THEN THE Spell_Parser SHALL return a `SpellError` whose `message` identifies the array index and the expected type.
9. IF the YAML front-matter is syntactically invalid, THEN THE Spell_Parser SHALL return a `SpellError` with a human-readable parse failure message.
10. THE Spell_Parser SHALL never throw uncaught exceptions; all failures MUST be returned as `SpellError` values.

---

### Requirement 3: Property-Based Testing of the Spell Parser

**User Story:** As a developer, I want automated property tests on the spell parser, so that I can confidently refactor the parser without introducing silent regressions.

#### Acceptance Criteria

1. WHEN fast-check generates an arbitrary valid Spell object (including cases where `demoReplies` is present and non-empty) and serializes it to YAML+Markdown, THE Spell_Parser SHALL parse that serialized form into a Spell object where every field value — including `demoReplies` — is deeply equal to the corresponding field value in the original object.
2. WHEN fast-check generates input with any field declared required in the Spell schema removed or set to `null`, THE Spell_Parser SHALL return a `SpellError` whose `message` is a non-empty string and SHALL NOT return a Spell object.
3. THE Spell_Parser SHALL, for any valid Spell object (with or without `demoReplies`), produce a result from two consecutive parse–serialize–parse cycles whose every field value — including `demoReplies` — is deeply equal to the result of the first parse cycle.
4. WHEN fast-check generates an arbitrary string that contains no YAML front-matter block delimited by `---` markers, THE Spell_Parser SHALL return a `SpellError` with a non-empty `message` and SHALL NOT return a Spell object.
5. WHEN fast-check generates a string with syntactically valid YAML front-matter whose field values do not conform to the types defined in the Spell schema, THE Spell_Parser SHALL return a `SpellError` with a non-empty `message` and SHALL NOT return a Spell object.

---

### Requirement 4: AI Provider Interface and Implementations

**User Story:** As a developer, I want all AI providers to implement the same interface, so that the Chat_Runner can switch providers at runtime without any changes to its own code.

#### Acceptance Criteria

1. THE Skeleton SHALL export an `AIProvider` TypeScript interface with a single method `generate(spell: Spell, messages: Message[]): AsyncIterable<string>` where `Spell` is the active prompt configuration object and `Message` is a chat turn object each containing a role and content string; IF `generate` cannot produce output, THEN THE AIProvider implementation SHALL throw an error rather than yield an empty or partial stream.
2. THE Gemini_Provider SHALL implement `AIProvider` using the Google Gemini API, reading the API key from the `GEMINI_API_KEY` environment variable; IF `GEMINI_API_KEY` is absent or empty at instantiation time, THEN THE Gemini_Provider SHALL throw an error indicating the missing key before any API call is made.
3. THE Groq_Provider SHALL implement `AIProvider` using the Groq API, reading the API key from the `GROQ_API_KEY` environment variable; IF `GROQ_API_KEY` is absent or empty at instantiation time, THEN THE Groq_Provider SHALL throw an error indicating the missing key before any API call is made.
4. THE BYO_Key_Provider SHALL implement `AIProvider` accepting an API key supplied by the user at runtime as a constructor or method argument; WHILE the browser session is active, THE BYO_Key_Provider SHALL hold the key only in JavaScript heap memory and SHALL never write it to localStorage, sessionStorage, cookies, or any outbound request header or body other than the target AI provider's API endpoint.
5. THE Demo_Provider SHALL implement `AIProvider` returning replies selected from the active Spell's `demoReplies` array in round-robin order, requiring no API key; IF the active Spell contains no `demoReplies` entries, THEN THE Demo_Provider SHALL yield a single hardcoded string indicating that no demo content is configured for this Spell.
6. WHEN any configured AI_Provider's `generate` call throws an error or the required API key is absent, THE Chat_Runner SHALL invoke Demo_Provider for that turn and SHALL display a non-dismissible inline notice within the chat message area indicating that Demo Mode is active for the duration of the session.
7. THE Skeleton SHALL export a `createProvider(config: ProviderConfig): AIProvider` factory function where `ProviderConfig` is a discriminated union with a required `type` field whose accepted values are `"gemini"`, `"groq"`, `"byo"`, and `"demo"`, so apps can instantiate providers without importing provider classes directly; IF `config.type` is not one of the accepted values, THEN THE factory SHALL throw an error indicating the unrecognised provider type.

---

### Requirement 5: Streaming Chat Runner

**User Story:** As a user, I want the assistant's reply to stream into the chat panel word by word, so that the experience feels responsive and alive rather than making me wait for the full response.

#### Acceptance Criteria

1. THE Chat_Runner SHALL accept the active Spell, the full conversation history, and an AI_Provider instance, then stream the AI_Provider's response token by token to the caller.
2. THE Chat_Runner SHALL construct the system prompt by concatenating the Spell's `persona` field, then the Spell's body text, then the Spell's `tone` field as a directive sentence, in that order, and place this combined text as the first message in the conversation before all history entries.
3. WHEN a streaming response begins, THE Conjuring_Chamber SHALL display the Ghost_Orb until the first token arrives, then replace it with the incrementally rendered message.
4. IF no token is received within 30 seconds of the streaming response beginning, THEN THE Conjuring_Chamber SHALL hide the Ghost_Orb and display an error message indicating the provider did not respond in time.
5. THE Chat_Runner SHALL pass tool definitions from the Tool_Registry to the AI_Provider when the active Spell declares tools.
6. WHEN an AI_Provider returns a tool call in its response, THE Chat_Runner SHALL execute the corresponding Tool from the Tool_Registry, append the tool result to the message history, and issue a new AI_Provider streaming request with the updated history before delivering further tokens to the caller.
7. WHEN a streaming error occurs mid-response, THE Chat_Runner SHALL emit the partial response received so far followed by an inline error notice distinguishable from normal message text, without crashing the UI.

---

### Requirement 6: Live Spell Editor

**User Story:** As a user, I want to edit my spell live in the browser and immediately see the assistant update, so that I can tune my assistant without touching a file system.

#### Acceptance Criteria

1. THE Grimoire_Editor SHALL display the raw text of the currently active Spell in an editable text area; IF no Spell is active, THEN THE Grimoire_Editor SHALL display an empty editable text area.
2. WHEN the user presses the "Cast Spell" button, THE Grimoire_Editor SHALL pass the full current text of the editable text area to the Spell_Parser.
3. WHEN the Spell_Parser returns a valid Spell, THE Conjuring_Chamber SHALL remove all previously displayed messages from its visible message history.
4. WHEN the Spell_Parser returns a valid Spell, THE Chat_Runner SHALL reinitialize such that subsequent responses are governed solely by the new Spell, with no influence from any prior Spell or conversation.
5. WHEN the Spell_Parser returns a `SpellError`, THE Grimoire_Editor SHALL display the error message in a region directly adjacent to the editable text area without clearing the Conjuring_Chamber.
6. WHEN the "Cast Spell" button is pressed, THE UI SHALL trigger the Rune_Circle animation, and THE Chat_Runner SHALL not reinitialize until the Rune_Circle animation has completed.
7. WHILE the Spell_Parser is validating, THE "Cast Spell" button SHALL be disabled to prevent duplicate submissions.

---

### Requirement 7: Provider Settings (Potion Shelf)

**User Story:** As a user, I want to switch AI providers and enter my own API key without editing any files, so that I can run the assistant for free using my preferred provider.

#### Acceptance Criteria

1. THE Potion_Shelf SHALL present four provider options: Gemini, Groq, BYO Key, and Demo Mode.
2. WHEN the user selects Gemini or Groq, THE Potion_Shelf SHALL display the active provider name and show a visual indicator with two distinct states: one indicating the environment variable key is present, and one indicating it is absent.
3. WHEN the user selects BYO Key, THE Potion_Shelf SHALL show a password input field and a submit button for entering the API key.
4. THE BYO Key input field SHALL be of type `password` so the key is not visible in plain text on screen.
5. WHEN the user submits a BYO Key via the submit button or the Enter key, THE Chat_Runner SHALL use that key for all subsequent requests without persisting it to any storage that survives a page reload.
6. IF the user submits a BYO Key with an empty input field, THEN THE Potion_Shelf SHALL display an error indicating a key is required and SHALL NOT change the active provider.
7. WHEN the user selects Demo Mode, THE Chat_Runner SHALL use Demo_Provider for all subsequent responses.
8. THE Potion_Shelf SHALL display the currently active provider name on initial load and after every provider change.
9. WHEN the active provider's API call fails, THE Potion_Shelf SHALL switch the active provider to Demo Mode, reflect that change in the displayed provider name, and show a dismissible notification explaining the fallback that disappears automatically after 5 seconds if not dismissed.

---

### Requirement 8: Shop Helper App

**User Story:** As a Nigerian trader, I want an AI assistant that knows my shop's stock and prices and can speak English and Pidgin, so that I can get quick help with sales and customer messages without hiring extra staff.

#### Acceptance Criteria

1. THE Shop_Helper SHALL load a `.spell.md` file whose `languages` field includes both `English` and `Pidgin`.
2. THE Shop_Helper SHALL register the following tools in its Tool_Registry: `log_sale`, `check_stock`, and `draft_customer_reply`.
3. THE `log_sale` tool SHALL accept `item`, `quantity`, and `price` parameters and append a sale record containing those three fields plus a timestamp to the local sales JSON file.
4. THE `check_stock` tool SHALL accept an `item` parameter and return the current stock count as a non-negative integer from the local inventory JSON file; IF the item is not found in the inventory, THEN THE `check_stock` tool SHALL return a count of zero.
5. THE `draft_customer_reply` tool SHALL accept a `customer_message` parameter and return a draft reply: in Pidgin if the message contains at least one recognised Pidgin marker word, in English for all other messages.
6. WHEN the assistant invokes `log_sale`, THE Chat_Runner SHALL include in the streamed reply a confirmation message that states the item name, quantity, and price that were recorded.
7. THE Shop_Helper spell body SHALL contain at least 5 distinct product entries, each specifying a product name, unit price in Naira, and current stock quantity, representative of a small Nigerian retail shop.
8. WHEN the Shop_Helper is started without a configured API key, THE Shop_Helper SHALL enter Demo Mode in which all tool calls return pre-defined fixture responses and the assistant reply is generated from a fixed template, without making any external API requests.

---

### Requirement 9: Study Helper App

**User Story:** As a student, I want an AI assistant that can explain topics, make quizzes, and summarize my notes, so that I can study more effectively without needing a human tutor.

#### Acceptance Criteria

1. THE Study_Helper SHALL load a `.spell.md` file whose `languages` field includes `English`.
2. THE Study_Helper SHALL register the following tools in its Tool_Registry: `explain_topic`, `make_quiz`, and `summarize_notes`.
3. THE `explain_topic` tool SHALL accept a `topic` parameter and return an explanation of no more than 300 words that defines all domain-specific terms it uses.
4. THE `make_quiz` tool SHALL accept a `topic` parameter and an optional `num_questions` parameter (integer between 1 and 20, default 5), and return a quiz where each question presents exactly 4 answer choices with one correct answer identified.
5. THE `summarize_notes` tool SHALL accept a `notes` parameter (raw text) and return a summary containing between 3 and 7 bullet points, each expressed as a single sentence.
6. WHERE Demo_Mode is enabled, THE Study_Helper SHALL make all three tools available and return a pre-generated stub response for each tool invocation without requiring an API key.

---

### Requirement 10: Haunted UI — Spellbook Theme

**User Story:** As a user, I want the app to look and feel like a real magical grimoire, so that using it is memorable and atmospheric rather than feeling like a generic chat app.

#### Acceptance Criteria

1. THE UI SHALL use a black background (`#000000`), blood red (`#8b0000`) as the primary accent color, bone white (`#f5f0e8`) for body text, and faint gold (`#b8860b`) for decorative elements.
2. THE UI SHALL apply a decorative serif display font (such as a Gothic or blackletter typeface) to all headings, spell names, and button labels, with a legible serif or sans-serif fallback font for environments where the primary font fails to load.
3. THE UI SHALL display a continuously drifting fog layer in the background such that all text and interactive elements maintain a contrast ratio of at least 4.5:1 against the fog-overlaid background at all times.
4. THE UI SHALL display floating ember particles in the background at a density that sustains a minimum frame rate of 60 fps and a scroll-input latency no greater than 100 ms on a mid-range mobile device.
5. WHEN the app first loads, THE UI SHALL play an opening spellbook animation lasting no more than 4 seconds, and SHALL provide a visible skip control that dismisses the animation immediately when activated.
6. WHEN a new AI message token arrives, THE UI SHALL render it with an ink-writing effect in which each character appears sequentially at a rate of 20–40 ms per character.
7. WHEN the user presses "Cast Spell", THE UI SHALL display the Rune_Circle animation for 1–2 seconds before the assistant reinitializes.
8. WHILE the AI_Provider is generating a response, THE Conjuring_Chamber SHALL display the Ghost_Orb pulsing animation in place of the message until the first token arrives.
9. THE UI SHALL provide a sound toggle that is off by default.
10. WHEN the sound toggle is enabled, THE UI SHALL play ambient audio effects on the following interactions: sending a message, receiving the first token of an AI response, and activating the "Cast Spell" button.
11. IF the user's browser reports `prefers-reduced-motion: reduce`, THEN THE UI SHALL disable all decorative animations and transitions.
12. THE UI SHALL be fully usable on mobile devices with touch targets of at least 44 × 44 CSS pixels and a responsive layout that works at viewport widths from 320 px upward.
13. WHILE the app is in a loading or AI-response-generation state, THE UI SHALL display the Ghost_Orb animation in place of a spinner or blank screen.

---

### Requirement 11: Spell Validation Kiro Hook

**User Story:** As a developer editing a spell file, I want immediate validation feedback when I save, so that I catch schema errors before they reach the running app.

#### Acceptance Criteria

1. WHEN a `.spell.md` file is saved in the workspace, THE Spell_Hook SHALL invoke the Spell_Parser on the saved file.
2. WHEN the Spell_Parser returns a valid Spell, THE Spell_Hook SHALL write a message to the Kiro hook output channel containing the spell name and indicating validation passed.
3. WHEN the Spell_Parser returns a `SpellError`, THE Spell_Hook SHALL write a message to the Kiro hook output channel containing the error type and the name of the field that failed validation.
4. WHEN a `.spell.md` file is saved in the workspace, THE Spell_Hook SHALL report the parser result during that hook invocation.
5. IF the Spell_Parser fails to execute (file unreadable or parser crash), THEN THE Spell_Hook SHALL report that validation could not be completed and why.

---

### Requirement 12: Lint and Test Kiro Hook

**User Story:** As a developer, I want lint and unit tests to run automatically when I save a source file, so that regressions are caught immediately without leaving the editor.

#### Acceptance Criteria

1. WHEN any `.ts`, `.tsx`, `.js`, or `.jsx` file is saved in the workspace, THE Dev_Hook SHALL execute the `lint` script defined in the workspace `package.json`.
2. WHEN any `.ts`, `.tsx`, `.js`, or `.jsx` file is saved in the workspace, THE Dev_Hook SHALL execute the `test` script defined in the workspace `package.json`.
3. IF the `lint` or `test` script is not defined in `package.json`, THEN THE Dev_Hook SHALL skip that script and include a warning in its response indicating which script was not found.
4. IF lint or tests produce a non-zero exit code, THEN THE Dev_Hook SHALL inspect the failure, make the smallest relevant fix without reverting unrelated edits, and rerun the failing check; if blocked, it SHALL report the failure and its output.
5. WHEN lint and tests both exit with code 0, THE Dev_Hook SHALL report that lint and tests passed, and SHALL NOT claim success when a check was skipped or failed.

---

### Requirement 13: README and Developer Documentation

**User Story:** As a first-time contributor or evaluator, I want clear setup and usage documentation, so that I can get the project running without reading source code.

#### Acceptance Criteria

1. THE README SHALL include step-by-step setup instructions in the following order: cloning the repository, running `npm install` from the repository root, and starting each app using the documented start command for that app.
2. THE README SHALL explain how to obtain a Gemini API key by providing the URL `https://aistudio.google.com` and stating that account creation is free.
3. THE README SHALL describe the Spell format with a complete annotated example `.spell.md` file that includes at least one instance of each supported top-level field defined in the Spell format specification.
4. THE README SHALL describe how to run `shop-helper` and `study-helper` individually, specifying the exact command and working directory required for each app.
5. THE README SHALL include deployment notes for Vercel that specify: how to link the repository, which environment variables must be set (including `GEMINI_API_KEY`), and which directory to designate as the root for each app deployment.
6. THE README SHALL include either the full text of the MIT license or a relative hyperlink to the `LICENSE` file located in the repository root.
