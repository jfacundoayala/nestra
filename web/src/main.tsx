import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { Safe } from './components/Safe'
import { LanguageProvider } from './i18n'
import { VisitProvider } from './visit'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Safe>
      <LanguageProvider><VisitProvider><App /></VisitProvider></LanguageProvider>
    </Safe>
  </StrictMode>,
)
