import { en, type Messages } from './en';
import { fi } from './fi';

/** To add a language: copy en.ts, translate it, and list it here. */
export const languages: Record<string, { name: string; locale: string; messages: Messages }> = {
  en: { name: 'English', locale: 'en-GB', messages: en },
  fi: { name: 'Suomi', locale: 'fi-FI', messages: fi },
};
export const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''));
/** The player's own choice, else the browser's language if the game has it, else English. */
export function pickLanguage(chosen: string | null, browser: string): string {
  if (chosen && languages[chosen]) return chosen;
  const code = browser.toLowerCase().split('-')[0]!;
  return languages[code] ? code : 'en';
}
