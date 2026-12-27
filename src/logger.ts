import type { Clock } from './clock';

export type Logger = (scope: string, message: string) => void;

/** Writes `HH:MM:SS.mmm [scope] message` using the given clock. */
export function createLogger(clock: Clock, write: (line: string) => void = console.log): Logger {
  return (scope, message) => {
    const time = new Date(clock.now()).toISOString().slice(11, 23);
    write(`${time} [${scope}] ${message}`);
  };
}
