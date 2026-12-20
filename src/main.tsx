import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './bricks/ui/base.css'
import './bricks/apps/apps.css'
import { App } from './shell/App'

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
