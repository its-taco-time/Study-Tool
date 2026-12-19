import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './App'
import { bundledLibrary } from './content/bundledLibrary'
import { registerAppUpdate } from './pwa/registerAppUpdate'
import { openLearnerStore } from './storage/learnerStore'

const store = openLearnerStore()
const update = registerAppUpdate()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App library={bundledLibrary} store={store} update={update} />
  </StrictMode>,
)
