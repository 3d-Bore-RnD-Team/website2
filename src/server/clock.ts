import { randomBytes, randomUUID } from "node:crypto";

export interface Clock {
  readonly now: () => Date;
}

export interface IdSource {
  readonly randomBytes: (size: number) => Buffer;
  readonly randomUUID: () => string;
}

export const systemClock: Clock = {
  now: () => new Date(performance.timeOrigin + performance.now()),
};

export const systemIdSource: IdSource = {
  randomBytes: (size) => randomBytes(size),
  randomUUID: () => randomUUID(),
};
