import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/screens.css';
import './styles/exercise.css';
import { App } from './App';
import { loadContent } from './lib/content';
import { initSettings } from './lib/settings';
import { initProgress } from './lib/srs';
import { requestPersistence } from './lib/db';
import { registerSW } from './lib/pwa';

initSettings().then(() => initProgress());
loadContent();
requestPersistence();
registerSW();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
