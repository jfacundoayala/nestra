import { Component, type ReactNode } from 'react'
import { TEXTS, type TextKey } from '../i18n/texts'
import { restart } from '../store'

/** What went wrong may be the language itself, so this says it in both. */
const both = (key: TextKey) => TEXTS[key].map((text, i) => <span key={text} lang={i ? 'en' : 'es'}>{text}</span>)
const goHome = () => location.assign('/')

/** If a screen breaks there is a way out, and not a blank page. */
export class Safe extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false }
  static getDerivedStateFromError = () => ({ broken: true })
  override render() {
    if (!this.state.broken) return this.props.children
    return (
      <main className="broken" role="alert">
        <h1>NESTRA</h1>
        <p>{both('broken')}</p>
        <button className="cta wide" onClick={goHome}>{both('home')}</button>
        <button className="outline wide" onClick={() => { restart(); goHome() }}>{both('brokenRestart')}</button>
      </main>
    )
  }
}
