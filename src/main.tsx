import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { CatchCrash } from './components/Crash'
import { GameProvider } from './store'
import { setUpRefresh } from './refresh'
import './styles.css'

setUpRefresh()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CatchCrash>
      <GameProvider>
        <App />
      </GameProvider>
    </CatchCrash>
  </StrictMode>,
)
