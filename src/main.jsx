import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import { GlobalStorageProvider } from './hooks/GlobalContext.jsx'
import './index.css'
import { registerSW } from 'virtual:pwa-register'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <GlobalStorageProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </GlobalStorageProvider>
  </React.StrictMode>
)

  registerSW({ immediate: true })