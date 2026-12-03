# Wicked Grimoire

Wicked Grimoire turns a plain-text spell into a working AI chat assistant. One
reusable TypeScript engine powers two Next.js apps: Shop Helper for Nigerian
traders and Study Helper for students. No coding is needed to edit a spell.

## Requirements

- Node.js 20 or newer
- npm

## Install and run

Run commands from the repository root, one at a time:

```powershell
npm install
npm run dev:shop
```

In a second terminal, start the study app:

```powershell
npm run dev:study
```

Next.js uses port 3000 when available and selects another free port if needed.
Both apps start in **Demo Mode** when no provider key is configured. Demo Mode
uses the spell's scripted replies and sample tool results; it needs no API key
and does not call an AI service.

Useful repository checks:

```powershell
npm run validate:spell -- --file apps/shop-helper/spells/shop.spell.md
npm run test
npm run lint
npm run build
```

`npm run validate:spell -- --file <path>` validates a spell with the shared
`parseSpell` parser. It prints the spell name on success, or a specific parser
error on failure.

## Configure an AI provider

### Gemini free tier

1. Sign in to [Google AI Studio](https://aistudio.google.com/).
2. Open the API key page and create a key for your project:
   [Get an API key](https://aistudio.google.com/app/apikey).
3. Add it to the app's local environment file. For Shop Helper, create
   `apps/shop-helper/.env.local`; for Study Helper, create
   `apps/study-helper/.env.local`:

   ```dotenv
   GEMINI_API_KEY=your-key-from-google-ai-studio
   ```

4. Restart that app's development server and select Gemini in Provider settings.

Google's free-tier availability and usage limits can change; check the current
Google AI Studio terms and quotas. Never commit or share an API key.

Groq is also supported through `GROQ_API_KEY` in the same app-level
`.env.local` file. Set environment variables in the deployment provider when
deploying. Keys from these variables are used by server-side routes only.

The **Paste your own key** option keeps the key in browser memory for that tab
and sends it directly to the selected provider; it is not saved or sent to the
app's API routes. Use it only on a device you trust. Switch to Demo Mode to use
the app without credentials.

## Write a spell

A spell is a Markdown file with YAML front matter. The required fields are
`name`, `persona`, `languages`, `tone`, `tools`, and `starter_questions`.
`demoReplies` and `version` are optional. The Markdown body contains supporting
facts and notes. Available tools must be registered by the app and declared in
the spell before the assistant can use them.

Example:

```markdown
---
# The name shown for this assistant.
name: Market Guide
# The assistant's role and point of view.
persona: You are a helpful guide for a neighborhood market stall.
# Languages the assistant should understand and use.
languages:
  - English
  - Pidgin
# Keep the voice consistent and easy to understand.
tone: Friendly, concise, and respectful
# Tool names must also exist in the app's tool registry.
tools:
  - check_stock
# Prompts offered to the user when the chat is empty.
starter_questions:
  - What is available today?
  - Help me check an item's stock.
# Scripted replies make this spell useful in offline Demo Mode.
demoReplies:
  - Welcome. Tell me what you would like to know.
---

## Market notes

Opening hours: Monday to Saturday, 8 am to 6 pm.
Confirm today's stock with the check_stock tool.
```

Save spells with a `.spell.md` extension. The spell-save hook runs the shared
validator and reports the spell name or a specific field error. You can also
run the validator yourself with the command above. Cast a valid edit in the
app to apply it; invalid edits are reported without clearing the current chat.

## Apps and tools

- **Shop Helper** — English and Nigerian Pidgin; `log_sale`, `check_stock`,
  and `draft_customer_reply`. Sample products are in
  `apps/shop-helper/data/inventory.json`; sales are written to
  `apps/shop-helper/data/sales.json` when the real tool is used. Demo Mode
  shows sample results without changing those files.
- **Study Helper** — `explain_topic`, `make_quiz`, and `summarize_notes`.
  Quiz generation validates the requested question count and response shape.

The apps share the engine in `skeleton/` and use JSON files or in-memory state;
there is no database. In particular, local JSON file writes are not durable
storage on Vercel's serverless runtime.

## Deploy to Vercel

Create a separate Vercel project for each app, connected to this repository.
For each project:

1. Choose the **Next.js** framework preset.
2. Set **Root Directory** to the app folder:
   - Shop Helper: `apps/shop-helper`
   - Study Helper: `apps/study-helper`
3. Enable including source files outside the root directory so Vercel can
   build the shared `skeleton/` workspace.
4. Set **Build Command** to `npm run vercel-build`.
   Each app defines a `prevercel-build` lifecycle script that builds the
   `skeleton` workspace first; `vercel-build` then runs that app's Next.js
   production build. Keep the repository-root `package-lock.json` and npm
   workspace configuration available to the build.
5. Add `GEMINI_API_KEY` and/or `GROQ_API_KEY` in the Vercel project's
   Environment Variables if you want those providers. Without them, the app
   starts in Demo Mode.

For deployments that need durable shop sales, replace the JSON-file storage
with a persistent data service; serverless filesystem writes may be temporary
or isolated between instances.

## License

This project is released under the [MIT License](./LICENSE).
