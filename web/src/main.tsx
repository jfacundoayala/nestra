import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { LanguageProvider } from './i18n'
import { StoreProvider } from './store'
import { VisitProvider } from './visit'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageProvider>
      <StoreProvider><VisitProvider><App /></VisitProvider></StoreProvider>
    </LanguageProvider>
  </StrictMode>,
)
