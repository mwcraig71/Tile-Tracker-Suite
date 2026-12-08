// pino's call shape (fields first, message second) on console, which Workers logs keep.
type Fields = Record<string, unknown> | string;
const log = (fn: (...a: unknown[]) => void) => (fields: Fields, msg?: string, ...rest: unknown[]) =>
  typeof fields === "string" ? fn(fields, msg ?? "", ...rest) : fn(msg ?? "", fields, ...rest);
export const logger = { info: log(console.log), warn: log(console.warn), error: log(console.error), debug: log(console.debug) };
