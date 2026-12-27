import type { Knex } from "knex";

/* A running API with root, and two storages: the one the tenant is on, and the one it's copied to. */
export interface CopyBackend {
    /* Sends a GraphQL request as root, and throws on errors. */
    graphql(query: string, variables: Record<string, unknown>): Promise<any>;
    /* The storage ids. */
    source: string;
    target: string;
    /* The source has no count of its own for key-values, so what expires after the copy still counts. */
    areKeyValuesCountedByCopy: boolean;
    /* A connection to the target. */
    knex: Knex;
    close(): Promise<void>;
}
