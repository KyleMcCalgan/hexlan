export const BANNED: ReadonlyArray<{ len: number; fnv: number; sha256: string }>;
export function findBanned(text: string): Array<{ line: number; len: number }>;
