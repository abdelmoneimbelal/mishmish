import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './style.css';
import './android.css';
import { applyTheme, loadTheme, watchSystemTheme } from './theme';
import { applyLang, loadLang } from './chrome';

applyTheme(loadTheme());
applyLang(loadLang());
watchSystemTheme();
createRoot(document.getElementById('root')!).render(<App />);
