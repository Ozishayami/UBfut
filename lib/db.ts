import "server-only";
import postgres from "postgres";

let sql: postgres.Sql | undefined;

export function getSql() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  // prepare: false keeps this working behind transaction-mode poolers (Supabase, Neon).
  return (sql ??= postgres(process.env.DATABASE_URL, {
    prepare: false,
    max: 5,
    connect_timeout: 10,
    transform: { column: { from: postgres.toCamel, to: postgres.fromCamel } },
  }));
}
