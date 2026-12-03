# Product Steering — Wicked Grimoire

Wicked Grimoire turns a plain-text spell into a working AI assistant. It is a Kiroween 2026 Skeleton Crew hackathon entry: one engine, two apps.

## North Star

Must cost users nothing to run:
- **Gemini free tier** — default provider (key from Google AI Studio)
- **Groq fallback** — free-tier alternative
- **Paste-your-own-key (BYO Key)** — held only in browser memory, never saved or logged
- **Demo Mode** — scripted replies, works with zero API key; auto-activates when all other providers fail

## Audience

Nigerian traders and students. The product must feel premium and spooky, not academic or corporate.

## Language Support

English and Nigerian Pidgin. Both must be first-class — spell files declare supported languages and the assistant responds in kind.

## What a Spell Is

A `.spell.md` file: a YAML front-matter header (name, persona, languages, tone, tools, starter_questions) followed by a Markdown body (the knowledge the assistant draws from). Spells are the only configuration surface a non-developer needs to touch.

## Two Apps, One Engine

- **shop-helper** — for Nigerian traders: price lookup, stock check, draft customer replies
- **study-helper** — for students: explain topics, generate quizzes, summarize notes

Both apps share the `/skeleton` engine. They differ only in their spell file and tool implementations.

## Success Criteria

A first-time user with zero coding knowledge should be able to drop a `.spell.md` file, set an optional API key, and have a working AI assistant in under five minutes.
