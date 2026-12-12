import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema.ts";

export const createDb = (databaseUrl: string) => {
  if (databaseUrl.trim() === "") throw new Error("DATABASE_URL is required");
  return drizzle({ client: neon(databaseUrl), schema });
};
