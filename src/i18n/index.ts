import { en, type Messages } from './en';
import { fi } from './fi';

/** To add a language: copy en.ts, translate it, and list it here. */
export const languages: Record<string, { name: string; locale: string; messages: Messages }> = {
  en: { name: 'English', locale: 'en-GB', messages: en },
  fi: { name: 'Suomi', locale: 'fi-FI', messages: fi },
};
export const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''));
