import type { Knex } from "knex";

/* A running API with root, and two storages: the one the tenant is on, and the one it's copied to. */
export interface CmsCopyBackend {
    /* Sends a GraphQL request as root, and throws on errors. */
    graphql(query: string, variables: Record<string, unknown>): Promise<any>;
    /* The storage ids. */
    source: string;
    target: string;
    /* A connection to the target. */
    knex: Knex;
    close(): Promise<void>;
}
