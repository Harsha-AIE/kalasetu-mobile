import { createTranslator } from '../../../../shared/src/utils/i18n';
import { en } from './en';

/**
 * English only for now. To add a language: create `hi.ts` exporting a
 * `Partial<Strings>` with the same shape, add it to the tables below, and call
 * setLanguage('hi') from the user's appLanguage.
 */
const translator = createTranslator(en, {});

export const t = translator.t;
export const setLanguage = translator.setLanguage;
export const getLanguage = translator.getLanguage;
export type { Strings } from './en';
