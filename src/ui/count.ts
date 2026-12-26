/** A number with its word, such as "1 slot" or "3 slots". */
export const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
