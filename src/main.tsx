import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import puzzleConfig from './data/puzzleConfig.json'
import wordData from './data/words-4.json'
import {ThemeProvider} from "./constants/ThemeProvider.tsx";
import './lib/analytics/posthog.ts'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <ThemeProvider>
            <App puzzleConfig={puzzleConfig} wordListSource={wordData.words} />
        </ThemeProvider>
    </React.StrictMode>,
)
