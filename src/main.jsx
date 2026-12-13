import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/bodoni-moda/opsz.css'
import '@fontsource-variable/bodoni-moda/opsz-italic.css'
import '@fontsource-variable/archivo/wdth.css'
import '@fontsource/ibm-plex-mono/500.css'
import App from './App.jsx'
import './styles.css'

// The canvas draws text too, so make sure the display face is ready early.
document.fonts?.load('600 40px "Bodoni Moda Variable"')
document.fonts?.load('italic 600 40px "Bodoni Moda Variable"')
document.fonts?.load('600 16px "Archivo Variable"')

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
