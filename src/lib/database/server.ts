import "server-only";
import postgres from "postgres";
import { parseAppServerDatabaseSsl, parseAppServerDatabaseUrl } from "./config";

let connection: ReturnType<typeof postgres> | undefined;

export function getAppServerDatabase() {
  const url = parseAppServerDatabaseUrl(
    process.env.DATABASE_URL_APP_SERVER,
    process.env.SUPABASE_PROJECT_REF,
  );
  if (!url) return null;
  if (!connection) {
    connection = postgres(url, {
      max: 2,
      prepare: false,
      connect_timeout: 5,
      idle_timeout: 20,
      max_lifetime: 60 * 10,
      ssl: parseAppServerDatabaseSsl(url, process.env.DATABASE_SSL_CA),
      onnotice: () => {},
    });
  }
  return connection;
}
