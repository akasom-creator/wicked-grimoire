import type { ReactNode } from 'react'

interface RuneCircleProps {
  active: boolean
  children: ReactNode
}

export function RuneCircle({ active, children }: RuneCircleProps) {
  return (
    <span className={`wg-rune-wrap${active ? ' wg-rune-active' : ''}`}>
      <span className="wg-rune-circle" aria-hidden="true">ᚠ · ᛟ · ᚷ · ᚨ · ᚱ</span>
      {children}
    </span>
  )
}
