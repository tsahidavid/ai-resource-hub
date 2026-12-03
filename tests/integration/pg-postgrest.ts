import type { Client } from "pg";

/**
 * A tiny stand-in for the slice of the PostgREST/supabase-js query builder that
 * SupabaseAdapter uses, executed against a real Postgres with the Supabase
 * auth stubs. Every statement runs as role `authenticated` with the user's JWT
 * subject set, so RLS policies, CHECK constraints, FKs and triggers all apply
 * exactly as they would behind PostgREST.
 */
type Result = { data: unknown; error: { message: string } | null };
type Filter = { col: string; kind: "eq" | "in" | "notin"; val: unknown };
const ident = (s: string) => {
  if (!/^[a-z_]+$/.test(s)) throw new Error(`bad identifier ${s}`);
  return s;
};

export function fakeSupabase(client: Client, userId: string) {
  let chain: Promise<unknown> = Promise.resolve();
  const run = (sql: string, params: unknown[]) => {
    const job = chain.then(async () => {
      await client.query("begin");
      try {
        await client.query("set local role authenticated");
        await client.query("select set_config('request.jwt.claim.sub', $1, true)", [userId]);
        const r = await client.query(sql, params);
        await client.query("commit");
        return r.rows as Record<string, unknown>[];
      } catch (e) {
        await client.query("rollback");
        throw e;
      }
    });
    chain = job.catch(() => undefined);
    return job;
  };

  class Query implements PromiseLike<Result> {
    private op: "select" | "insert" | "upsert" | "delete" = "select";
    private rows: Record<string, unknown>[] = [];
    private filters: Filter[] = [];
    private orderBy?: { col: string; asc: boolean };
    private window?: { from: number; to: number };
    private ignoreDuplicates = false;
    constructor(private table: string) {}
    select() {
      this.op = "select";
      return this;
    }
    order(col: string, o?: { ascending?: boolean }) {
      this.orderBy = { col: ident(col), asc: o?.ascending ?? true };
      return this;
    }
    range(from: number, to: number) {
      this.window = { from, to };
      return this;
    }
    insert(rows: Record<string, unknown>[] | Record<string, unknown>) {
      this.op = "insert";
      this.rows = Array.isArray(rows) ? rows : [rows];
      return this;
    }
    upsert(rows: Record<string, unknown>[] | Record<string, unknown>, o?: { ignoreDuplicates?: boolean }) {
      this.op = "upsert";
      this.rows = Array.isArray(rows) ? rows : [rows];
      this.ignoreDuplicates = Boolean(o?.ignoreDuplicates);
      return this;
    }
    delete() {
      this.op = "delete";
      return this;
    }
    eq(col: string, val: unknown) {
      this.filters.push({ col: ident(col), kind: "eq", val });
      return this;
    }
    in(col: string, val: unknown[]) {
      this.filters.push({ col: ident(col), kind: "in", val });
      return this;
    }
    not(col: string, op: string, val: string) {
      if (op !== "in") throw new Error(`unsupported not.${op}`);
      this.filters.push({ col: ident(col), kind: "notin", val: val.replace(/^\(|\)$/g, "").split(",").filter(Boolean) });
      return this;
    }
    private where(params: unknown[]) {
      if (!this.filters.length) return "";
      const parts = this.filters.map((f) => {
        params.push(f.val);
        const p = `$${params.length}`;
        return f.kind === "eq" ? `${f.col} = ${p}` : f.kind === "in" ? `${f.col} = any(${p})` : `not (${f.col} = any(${p}))`;
      });
      return ` where ${parts.join(" and ")}`;
    }
    private async exec(): Promise<Result> {
      const t = `public.${ident(this.table)}`;
      const params: unknown[] = [];
      try {
        if (this.op === "select") {
          let sql = `select to_jsonb(x) as j from ${t} x${this.where(params)}`;
          if (this.orderBy) sql += ` order by ${this.orderBy.col} ${this.orderBy.asc ? "asc" : "desc"}`;
          if (this.window) sql += ` limit ${this.window.to - this.window.from + 1} offset ${this.window.from}`;
          return { data: (await run(sql, params)).map((r) => r.j), error: null };
        }
        if (this.op === "delete") {
          await run(`delete from ${t}${this.where(params)}`, params);
          return { data: null, error: null };
        }
        if (!this.rows.length) return { data: null, error: null };
        const cols = Object.keys(this.rows[0]).map(ident);
        let sql = `insert into ${t} (${cols.join(",")}) select ${cols.join(",")} from json_populate_recordset(null::${t}, $1::json)`;
        if (this.op === "upsert") {
          const set = cols.filter((c) => c !== "id").map((c) => `${c} = excluded.${c}`);
          sql += this.ignoreDuplicates || !set.length ? " on conflict (id) do nothing" : ` on conflict (id) do update set ${set.join(", ")}`;
        }
        await run(sql, [JSON.stringify(this.rows)]);
        return { data: null, error: null };
      } catch (e) {
        return { data: null, error: { message: e instanceof Error ? e.message : String(e) } };
      }
    }
    then<A = Result, B = never>(ok?: ((v: Result) => A | PromiseLike<A>) | null, fail?: ((e: unknown) => B | PromiseLike<B>) | null) {
      return this.exec().then(ok, fail);
    }
  }

  return { from: (table: string) => new Query(table) };
}
