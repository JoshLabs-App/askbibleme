declare module "*.module.css" {
  const classes: { readonly [key: string]: string };
  export default classes;
}

declare module "*.mjs";

declare module "sql.js" {
  export interface Database {
    exec(sql: string, params?: unknown[]): Array<{ columns: string[]; values: unknown[][] }>;
    run(sql: string, params?: unknown[]): Database;
    prepare(sql: string, params?: unknown[]): {
      step(): boolean;
      getAsObject(params?: unknown[]): Record<string, unknown>;
      bind(params?: unknown[]): boolean;
      free(): boolean;
    };
    export(): Uint8Array;
    close(): void;
  }
  export interface SqlJsStatic {
    Database: new (data?: ArrayLike<number> | Buffer | null) => Database;
  }
  export default function initSqlJs(config?: Record<string, unknown>): Promise<SqlJsStatic>;
}

interface RequestInit {
  next?: { revalidate?: number | false; tags?: string[] };
}
