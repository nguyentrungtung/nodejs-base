import './globals.css';
import { RouterProvider } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { queryClient } from '@shared/api/query-client';
import { router } from './router';
import { AuthProvider } from './providers/AuthProvider';
import { ThemeProvider } from './providers/ThemeProvider';
import { TooltipProvider } from '@shared/ui/tooltip';
import { usePublicSettings } from '@entities/settings/settings.api';
import { Helmet, HelmetProvider } from 'react-helmet-async';

function AppTitle() {
  const { data: publicSettings } = usePublicSettings();
  const siteName = publicSettings?.['app.name'] || 'MyApp';
  const metaTitle = publicSettings?.['seo.meta_title'] || siteName;
  const metaDesc = publicSettings?.['seo.meta_description'] || '';
  const metaKeywords = publicSettings?.['seo.meta_keywords'] || '';
  const faviconUrl = publicSettings?.['seo.favicon_url'] || '/favicon.ico';
  
  return (
    <Helmet>
      <title>{metaTitle}</title>
      {metaDesc && <meta name="description" content={metaDesc} />}
      {metaKeywords && <meta name="keywords" content={metaKeywords} />}
      <link rel="icon" href={faviconUrl} />
    </Helmet>
  );
}

export function App() {
  return (
    <HelmetProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <TooltipProvider delayDuration={100}>
              <AppTitle />
              <RouterProvider router={router} />
              <Toaster richColors position="top-right" />
            </TooltipProvider>
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </HelmetProvider>
  );
}
