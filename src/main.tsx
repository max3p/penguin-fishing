import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { App } from './app/App'
import { store } from './state/store'
// Pixel fonts (OFL): Tiny5 sits on an exact 5 px cap-height grid for body text; Pixelify Sans is the
// rougher, hand-drawn display face for titles.
import '@fontsource/tiny5/400.css'
import '@fontsource/pixelify-sans/700.css'
import './app/styles.css'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

createRoot(root).render(
  <StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </StrictMode>,
)
