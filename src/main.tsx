import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './App'
import { bundledLibrary } from './content/bundledLibrary'
import { openLearnerStore } from './storage/learnerStore'

const store = openLearnerStore()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App library={bundledLibrary} store={store} />
  </StrictMode>,
)
