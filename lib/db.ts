// One tiny interface over two Postgres engines:
//  - Neon (hosted) when DATABASE_URL is set, used on Vercel
//  - PGlite (Postgres compiled to WASM) for local runs and tests
import fs from "node:fs";
import path from "node:path";

export type Row = Record<string, any>;
export interface DB {
  query<T extends Row = Row>(sql: string, params?: unknown[]): Promise<T[]>;
  exec(sql: string): Promise<void>;
  /** Run fn on one connection inside a transaction (rolled back if readOnly or on error). */
  tx<T>(fn: (c: Pick<DB, "query" | "exec">) => Promise<T>, opts?: { readOnly?: boolean }): Promise<T>;
  close?(): Promise<void>;
}

let _db: Promise<DB> | null = null;

async function makeNeon(url: string): Promise<DB> {
  const { Pool, neonConfig } = await import("@neondatabase/serverless");
  if (typeof WebSocket !== "undefined") neonConfig.webSocketConstructor = WebSocket as any;
  const pool = new Pool({ connectionString: url, max: 4 });
  // Keep timestamps as plain text so India wall-clock times never shift through a time zone.
  const types = (await import("@neondatabase/serverless")).types;
  types.setTypeParser(1114, (v: string) => v); // timestamp without time zone
  types.setTypeParser(1082, (v: string) => v); // date
  types.setTypeParser(20, (v: string) => Number(v)); // bigint -> number (all our values are < 2^53)
  types.setTypeParser(1700, (v: string) => Number(v)); // numeric -> number
  return {
    async query(sql, params = []) { const r = await pool.query(sql, params as any[]); return r.rows as any; },
    async exec(sql) { await pool.query(sql); },
    async tx(fn, opts = {}) {
      const client = await pool.connect();
      try {
        await client.query(opts.readOnly ? "begin read only" : "begin");
        if (opts.readOnly) await client.query("set local statement_timeout = 4000");
        const c = {
          async query(sql: string, params: unknown[] = []) { const r = await client.query(sql, params as any[]); return r.rows as any; },
          async exec(sql: string) { await client.query(sql); },
        };
        const out = await fn(c);
        await client.query(opts.readOnly ? "rollback" : "commit");
        return out;
      } catch (e) { try { await client.query("rollback"); } catch {} throw e; }
      finally { client.release(); }
    },
    async close() { await pool.end(); },
  };
}

async function makePglite(dir?: string): Promise<DB> {
  const { PGlite } = await import("@electric-sql/pglite");
  const pg = new PGlite(dir);
  // Same output shapes as the Neon path: timestamps and dates as text, bigint/numeric as numbers.
  const parsers = {
    1114: (v: string) => v, 1082: (v: string) => v,
    20: (v: string) => Number(v), 1700: (v: string) => Number(v),
  };
  let chain: Promise<unknown> = Promise.resolve();   // PGlite is single-connection: serialise transactions
  const self: DB = {
    async query(sql, params = []) { const r = await pg.query(sql, params as any[], { parsers }); return r.rows as any; },
    async exec(sql) { await pg.exec(sql); },
    async tx(fn, opts = {}) {
      const run = async () => {
        await pg.exec(opts.readOnly ? "begin read only" : "begin");
        try {
          const out = await fn({ query: self.query, exec: self.exec });
          await pg.exec(opts.readOnly ? "rollback" : "commit");
          return out;
        } catch (e) { await pg.exec("rollback"); throw e; }
      };
      const p = chain.then(run, run); chain = p.catch(() => {}); return p as any;
    },
    async close() { await pg.close(); },
  };
  return self;
}

export async function openDb(opts: { url?: string; dir?: string; memory?: boolean } = {}): Promise<DB> {
  const url = opts.url ?? process.env.DATABASE_URL;
  if (url && !opts.memory) return makeNeon(url);
  const fallback = process.env.VERCEL ? "/tmp/pglite" : path.join(process.cwd(), ".pglite");   // Vercel: only /tmp is writable
  return makePglite(opts.memory ? undefined : (opts.dir ?? process.env.PGLITE_DIR ?? fallback));
}

export function db(): Promise<DB> {
  if (!_db) _db = openDb();
  return _db;
}

export function sqlFile(name: string): string {
  return fs.readFileSync(path.join(process.cwd(), "db", name), "utf8");
}

export async function migrate(d: DB) {
  await d.exec(sqlFile("schema.sql"));
  await d.exec(sqlFile("metrics.sql"));
}
