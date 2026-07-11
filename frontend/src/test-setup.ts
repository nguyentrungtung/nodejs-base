import '@testing-library/jest-dom';
import { vi } from 'vitest';
import viLocale from '../../backend/src/locales/vi.json';

function getTranslation(obj: Record<string, unknown>, path: string): string | undefined {
  let current: unknown = obj;
  for (const part of path.split('.')) {
    if (current && typeof current === 'object' && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return typeof current === 'string' ? current : undefined;
}

vi.mock('react-i18next', () => {
  return {
    useTranslation: () => ({
      t: (key: string, defaultValue?: string, options?: Record<string, unknown>) => {
        let value = getTranslation(viLocale as Record<string, unknown>, key) || defaultValue || key;
        if (options && typeof value === 'string') {
          Object.keys(options).forEach((optKey) => {
            value = value.replace(new RegExp(`{{${optKey}}}`, 'g'), String(options[optKey]));
          });
        }
        return value;
      },
      i18n: {
        changeLanguage: () => Promise.resolve(),
        language: 'vi',
      },
    }),
    initReactI18next: {
      type: '3rdParty',
      init: () => {},
    },
  };
});
