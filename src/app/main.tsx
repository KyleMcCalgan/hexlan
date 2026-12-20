import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { bootstrap } from './bootstrap';
import './styles.css';

const container = document.getElementById('root');
if (container === null) {
  throw new Error('Missing #root element');
}
const { applyUpdate } = bootstrap();
createRoot(container).render(
  <StrictMode>
    <App onApplyUpdate={applyUpdate} />
  </StrictMode>,
);
