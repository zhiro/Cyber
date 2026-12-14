import type { TFunction } from 'i18next';
import en from './locales/en.json';

// Issue and fix codes come from the API; unknown codes (e.g. added on the server later) fall back to the raw code.
export const issueLabel = (t: TFunction, code: string) =>
  code in en.Issues ? t(`Issues.${code as keyof typeof en.Issues}`) : code;

export const fixLabel = (t: TFunction, code: string) =>
  code in en.Fixes ? t(`Fixes.${code as keyof typeof en.Fixes}`) : code;
