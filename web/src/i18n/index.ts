import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';

// English only for now. To add Estonian: create locales/et.json with the same keys,
// add it to `resources`, and pick the language (e.g. from localStorage or navigator.language).
export const resources = {
  en: { translation: en },
} as const;

i18n.use(initReactI18next).init({
  resources,
  lng: 'en',
  fallbackLng: 'en',
  // React already escapes rendered text, so i18next must not escape it a second time.
  interpolation: { escapeValue: false },
  returnNull: false,
});

document.title = i18n.t('App.title');

export default i18n;
