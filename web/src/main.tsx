import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppDataProvider } from './data/AppData';
import { App } from './App';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div className="baustelle" role="note"><span>🚧 <b>Im Aufbau</b> · Die SR-Quittung wird gerade noch getestet.</span></div>
    <AppDataProvider>
      <App />
    </AppDataProvider>
  </StrictMode>,
);
