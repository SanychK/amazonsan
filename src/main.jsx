import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import AnalyticsConsent from './AnalyticsConsent.jsx'
import './styles.css'
import './ai-studio.css'
createRoot(document.getElementById('root')).render(<React.StrictMode><><App /><AnalyticsConsent /></></React.StrictMode>)
