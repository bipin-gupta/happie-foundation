import type { ReactNode } from 'react'

interface PageIntroProps {
  title: string
  intro?: string
  children?: ReactNode
}

/** Page heading block. React 19 hoists the <title> into <head>. */
export function PageIntro({ title, intro, children }: PageIntroProps) {
  return (
    <header className="mb-8">
      <title>{`${title} | Happie Foundation`}</title>
      <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">{title}</h1>
      {intro && <p className="mt-3 max-w-2xl text-lg text-ink-muted">{intro}</p>}
      {children}
    </header>
  )
}
