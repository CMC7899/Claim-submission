import React from 'react'
import { createRoot } from 'react-dom/client'
import { AuthProvider } from './store/auth'
import AppRouter from './components/AppRouter'

const rootEl = document.getElementById('root')!
const root = createRoot(rootEl)

root.render(
  <React.StrictMode>
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  </React.StrictMode>
)
