import { scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { IdSource } from "./clock.ts";

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { readonly cost: number; readonly blockSize: number; readonly parallelization: number },
) => Promise<Uint8Array>;

const SCRYPT = { cost: 16_384, blockSize: 8, parallelization: 1 } as const;
const KEY_LENGTH = 64;

export const hashPassword = async (password: string, ids: IdSource): Promise<string> => {
  const salt = ids.randomBytes(16);
  const derived = Buffer.from(await scryptAsync(password, salt, KEY_LENGTH, SCRYPT));
  return `${salt.toString("base64url")}:${derived.toString("base64url")}`;
};

export const verifyPassword = async (password: string, stored: string): Promise<boolean> => {
  const separator = stored.indexOf(":");
  if (separator <= 0) return false;
  const salt = Buffer.from(stored.slice(0, separator), "base64url");
  const expected = Buffer.from(stored.slice(separator + 1), "base64url");
  if (salt.length === 0 || expected.length === 0) return false;
  const derived = Buffer.from(await scryptAsync(password, salt, expected.length, SCRYPT));
  return timingSafeEqual(derived, expected);
};
