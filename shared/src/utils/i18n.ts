/** Dotted key paths to string leaves: 'tabs.home', 'orders.status.placed'. */
export type StringKey<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string
    ? `${P}${K}`
    : T[K] extends object
      ? StringKey<T[K], `${P}${K}.`>
      : never;
}[keyof T & string];

export type TVars = Record<string, string | number>;

/**
 * Builds a typed t() for a strings table. Missing keys in another language fall
 * back to the base table, then to the key itself.
 */
export function createTranslator<T extends object>(base: T, tables: Record<string, Partial<T>> = {}) {
  let lang = 'en';

  const lookup = (table: unknown, key: string): string | undefined => {
    let node: any = table;
    for (const part of key.split('.')) {
      if (node == null) return undefined;
      node = node[part];
    }
    return typeof node === 'string' ? node : undefined;
  };

  const t = (key: StringKey<T>, vars?: TVars): string => {
    const raw = lookup(tables[lang], key) ?? lookup(base, key) ?? key;
    if (!vars) return raw;
    return raw.replace(/\{(\w+)\}/g, (m, name) => (vars[name] !== undefined ? String(vars[name]) : m));
  };

  return {
    t,
    setLanguage: (code: string) => {
      lang = code;
    },
    getLanguage: () => lang,
  };
}
