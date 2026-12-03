# Design Steering — Wicked Grimoire

## Visual Language

**Dark, scary, premium.** Think a centuries-old spellbook unearthed at midnight, not a Halloween party supply store.

### Color Palette

| Token | Hex | Use |
|---|---|---|
| Background | `#000000` | Page and panel backgrounds |
| Blood Red | `#8b0000` | Primary accent, CTAs, borders |
| Bone White | `#f5f0e8` | Body text, chat messages |
| Faint Gold | `#b8860b` | Decorative runes, highlights, hover states |
| Shadow | `#1a0a0a` | Card backgrounds, elevated surfaces |

### Typography

- **Gothic display font** (e.g. Cinzel, UnifrakturMaguntia) — headings, spell names, button labels
- **Readable serif or sans-serif** (e.g. Lora, Inter) — chat messages, body text, settings
- Minimum body text size: 16 px. Never sacrifice readability for atmosphere.

## UI Effects

| Effect | Trigger | Notes |
|---|---|---|
| Drifting fog | Always (background) | CSS or canvas, low opacity, slow |
| Floating embers | Always (background) | Particle system, sparse |
| Candle flicker | On idle / ambient | Subtle glow pulse on accent elements |
| Ink-writing text | On new AI message | Characters appear as if drawn with a quill |
| Rune circle ritual | On "Cast Spell" press | Rotating glowing runes, 1-2 s, then resolves |
| Ghost orb | While AI is thinking | Soft pulsing orb, replaces typing indicator |
| Opening book animation | App load / spell cast | Spellbook opens, pages turn |
| Optional sound toggle | User setting | Off by default; ambient chime/creak sounds |

## Button Names

Replace generic labels with spooky equivalents:

| Generic | Spooky |
|---|---|
| Submit / Send | **Cast Spell** |
| Open / Start | **Summon Assistant** |
| Clear / Reset | **Banish Chat** |

## Interaction Principles

- Animations must **never block input**. Run them in parallel, not sequentially before the user can type.
- All decorative animations must be **disabled or reduced** when `prefers-reduced-motion` is set.
- Mobile-first layout. Touch targets ≥ 44 px.
- Loading states always show the ghost orb — never a blank screen or a plain spinner.
- Error messages must stay on-theme but remain clear: "The spell is broken: [specific reason]" not just "Error".

## Component Vocabulary

- **Spellbook** — the main layout wrapper (open-book metaphor)
- **Grimoire Editor** — the live spell editing panel
- **Conjuring Chamber** — the chat panel
- **Rune Bar** — the input row (text field + Cast Spell button)
- **Potion Shelf** — settings/provider switcher panel
