import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import wordData from './data/words.json'
import {ThemeProvider} from "./constants/ThemeProvider.tsx";
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <ThemeProvider>
            <App wordListSource={wordData.words} />
        </ThemeProvider>
    </React.StrictMode>,
)
