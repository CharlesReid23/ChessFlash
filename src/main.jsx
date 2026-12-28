import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import TopBar from './components/TopBar.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <TopBar />
    <App />
  </StrictMode>,
)
