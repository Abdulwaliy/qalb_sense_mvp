import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './App.css'
import App from './App.jsx'

// Auto-recover cleanly if a user's cached tab tries to load a stale chunk after a new deploy
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault()
  try {
    const lastReload = Number(sessionStorage.getItem('qalbsense_chunk_reload') || 0)
    if (Date.now() - lastReload < 15000) return
    sessionStorage.setItem('qalbsense_chunk_reload', String(Date.now()))
  } catch { /* ignore storage errors */ }
  window.location.reload()
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
