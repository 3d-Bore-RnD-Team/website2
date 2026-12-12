import { loadConfig, type ServerConfig } from "./config.ts";
import { createDb } from "./db/client.ts";

export const json = (body: unknown, status: number): Response =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

export const openAdminDb = (
  env: NodeJS.ProcessEnv,
): { readonly config: ServerConfig; readonly db: ReturnType<typeof createDb> } | null => {
  const config = loadConfig(env);
  if (config.databaseUrl === "") return null;
  return { config, db: createDb(config.databaseUrl) };
};

export const readJson = async (request: Request): Promise<unknown> => {
  try {
    return await request.json();
  } catch {
    return null;
  }
};
