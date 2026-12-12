import {
  LOGIN_FAILURE_LIMIT,
  LOGIN_FAILURE_MESSAGE,
  LOGIN_WINDOW_MS,
  SESSION_TTL_MS,
  issueSessionToken,
  loginRateKey,
  sessionIsCurrent,
  slidingWindow,
} from "./access.ts";
import type { IdSource } from "./clock.ts";
import { verifyPassword } from "./password.ts";

export interface AdminRecord {
  readonly id: string;
  readonly username: string;
  readonly displayName: string;
  readonly passwordHash: string;
  readonly isActive: boolean;
}

export interface SessionRecord {
  readonly adminId: string;
  readonly username: string;
  readonly displayName: string;
  readonly expiresAt: string;
  readonly isActive: boolean;
}

export interface SessionInsert {
  readonly adminId: string;
  readonly tokenHash: string;
  readonly expiresAt: string;
  readonly ipAddress: string | null;
  readonly userAgent: string | null;
}

export interface LoginStore {
  recentAttempts(bucket: string, since: string): Promise<readonly string[]>;
  recordAttempt(bucket: string, at: string): Promise<void>;
  findAdmin(username: string): Promise<AdminRecord | null>;
  insertSession(input: SessionInsert): Promise<void>;
  deleteSession(tokenHash: string): Promise<void>;
  findSession(tokenHash: string): Promise<SessionRecord | null>;
}

export interface PublicAdmin {
  readonly id: string;
  readonly username: string;
  readonly displayName: string;
}

export interface LoginSuccess {
  readonly ok: true;
  readonly token: string;
  readonly admin: PublicAdmin;
}

export interface LoginFailure {
  readonly ok: false;
  readonly status: 401 | 429;
  readonly message: string;
}

export const authenticate = async (input: {
  readonly username: string;
  readonly password: string;
  readonly ip: string;
  readonly userAgent: string | null;
  readonly now: Date;
  readonly ids: IdSource;
  readonly store: LoginStore;
}): Promise<LoginSuccess | LoginFailure> => {
  const bucket = loginRateKey(input.ip, input.username);
  const since = new Date(input.now.getTime() - LOGIN_WINDOW_MS).toISOString();
  const attempts = await input.store.recentAttempts(bucket, since);
  const decision = slidingWindow(attempts, input.now, LOGIN_FAILURE_LIMIT, LOGIN_WINDOW_MS);
  if (!decision.allowed) return { ok: false, status: 429, message: LOGIN_FAILURE_MESSAGE };
  const admin = await input.store.findAdmin(input.username);
  if (admin?.isActive !== true) {
    await input.store.recordAttempt(bucket, input.now.toISOString());
    return { ok: false, status: 401, message: LOGIN_FAILURE_MESSAGE };
  }
  const passwordOk = await verifyPassword(input.password, admin.passwordHash);
  if (!passwordOk) {
    await input.store.recordAttempt(bucket, input.now.toISOString());
    return { ok: false, status: 401, message: LOGIN_FAILURE_MESSAGE };
  }
  const issued = issueSessionToken(input.ids);
  await input.store.insertSession({
    adminId: admin.id,
    tokenHash: issued.tokenHash,
    expiresAt: new Date(input.now.getTime() + SESSION_TTL_MS).toISOString(),
    ipAddress: input.ip,
    userAgent: input.userAgent,
  });
  return {
    ok: true,
    token: issued.token,
    admin: { id: admin.id, username: admin.username, displayName: admin.displayName },
  };
};

export const endSession = async (tokenHash: string, store: LoginStore): Promise<void> => {
  await store.deleteSession(tokenHash);
};

export const currentAdmin = async (
  tokenHash: string | null,
  now: Date,
  store: LoginStore,
): Promise<PublicAdmin | null> => {
  if (tokenHash === null || tokenHash === "") return null;
  const session = await store.findSession(tokenHash);
  if (session === null || !session.isActive || !sessionIsCurrent(session.expiresAt, now)) return null;
  return { id: session.adminId, username: session.username, displayName: session.displayName };
};
