import i18next from 'i18next';
import middleware from 'i18next-http-middleware';
import path from 'path';
import fs from 'fs';

// Load locale files synchronously at startup
function loadLocale(lang: string): Record<string, unknown> {
  try {
    const filePath = path.join(__dirname, '../../locales', `${lang}.json`);
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return {};
  }
}

i18next
  .use(middleware.LanguageDetector)
  .init({
    preload: ['en', 'vi', 'fr'],
    fallbackLng: 'en',
    supportedLngs: ['en', 'vi', 'fr'],
    resources: {
      en: { translation: loadLocale('en') },
      vi: { translation: loadLocale('vi') },
      fr: { translation: loadLocale('fr') },
    },
    detection: {
      order: ['header'],
      lookupHeader: 'accept-language',
      caches: false,
    },
    interpolation: {
      escapeValue: false,
    },
  });

export const i18nMiddleware = middleware.handle(i18next);
export { i18next };
