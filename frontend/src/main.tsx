import { StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@app/App';
import '@shared/i18n/i18n';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading localization...</div>}>
      <App />
    </Suspense>
  </StrictMode>
);
