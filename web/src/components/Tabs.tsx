import type { KeyboardEvent, ReactNode } from 'react'

/**
 * One part of a screen at a time. All of them stay in the page, so what was typed or is under way in one goes on while another is seen.
 * With the keyboard, the arrows go from one to the next.
 */
export function Tabs<T extends string>({ label, tabs, now, onChange }: { label: string; tabs: readonly (readonly [id: T, name: string, content: ReactNode])[]; now: T; onChange: (id: T) => void }) {
  function move(event: KeyboardEvent<HTMLDivElement>) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    const next = tabs[(tabs.findIndex(([id]) => id === now) + step + tabs.length) % tabs.length]![0]
    onChange(next)
    document.getElementById(`tab-${next}`)?.focus()
  }
  return (
    <>
      <div className="tabs" role="tablist" aria-label={label} onKeyDown={move}>
        {tabs.map(([id, name]) => <button key={id} id={`tab-${id}`} role="tab" aria-selected={id === now} aria-controls={`part-${id}`} tabIndex={id === now ? 0 : -1} onClick={() => onChange(id)}>{name}</button>)}
      </div>
      {tabs.map(([id, , content]) => <div key={id} id={`part-${id}`} role="tabpanel" aria-labelledby={`tab-${id}`} hidden={id !== now}>{content}</div>)}
    </>
  )
}
