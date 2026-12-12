import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "./schema.ts";

neonConfig.webSocketConstructor = ws;

export const createDb = (databaseUrl: string) => {
  if (databaseUrl.trim() === "") throw new Error("DATABASE_URL is required");
  const pool = new Pool({ connectionString: databaseUrl });
  return drizzle({ client: pool, schema });
};
