import type { ReactNode } from 'react'

interface SpellbookLayoutProps {
  appName: string
  description: string
  children: ReactNode
}

export function SpellbookLayout({
  appName,
  description,
  children,
}: SpellbookLayoutProps) {
  return (
    <main className="wg-scene">
      <div className="wg-atmosphere" aria-hidden="true">
        <span className="wg-fog wg-fog-one" />
        <span className="wg-fog wg-fog-two" />
        <span className="wg-embers" />
      </div>
      <div className="wg-shell">
        <header className="wg-header">
          <p className="wg-eyebrow">Wicked Grimoire</p>
          <h1>{appName}</h1>
          <p className="wg-description">{description}</p>
        </header>
        {children}
      </div>
    </main>
  )
}
