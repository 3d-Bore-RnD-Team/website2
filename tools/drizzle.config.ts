import { defineConfig } from "drizzle-kit";

const databaseUrl = process.env["DATABASE_URL_UNPOOLED"] ?? "postgres://127.0.0.1:5432/db";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema.ts",
  out: "./src/server/db/migrations",
  dbCredentials: {
    url: databaseUrl,
  },
});
