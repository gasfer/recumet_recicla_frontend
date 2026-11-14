export const PROVIDER_TYPE_CODE_ORDER = ['A', 'B', 'C', 'D', 'F'] as const;
export const PROVIDER_TYPE_CODE_SET = new Set<string>(PROVIDER_TYPE_CODE_ORDER);

export function sortProviderTypes<T extends { code: string }>(types: T[]): T[] {
  return [...types]
    .filter(type => PROVIDER_TYPE_CODE_SET.has(String(type.code || '').toUpperCase()))
    .sort((left, right) => left.code.localeCompare(right.code, 'es', { sensitivity: 'base' }));
}
