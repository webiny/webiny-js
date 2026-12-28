import type { Knex } from "knex";
import type { LambdaTasks } from "./LambdaTasks.js";

/* A running API on Lambda with root and the Tenant Manager, and the storages a tenant moves between. */
export interface MoveBackend {
    handler: (event: any, context?: any) => Promise<any>;
    tasks: LambdaTasks;
    /* The storage ids. */
    source: string;
    target: string;
    /* A connection to the target. */
    knex: Knex;
    close(): Promise<void>;
}
