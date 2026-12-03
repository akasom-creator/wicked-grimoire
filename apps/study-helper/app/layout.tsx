import type { ReactNode } from 'react'
import '../../../skeleton/src/ui/assistant-workspace.css'

export const metadata = {
  title: 'Wicked Grimoire — Study Helper',
  description: 'A spell-powered study assistant.',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
