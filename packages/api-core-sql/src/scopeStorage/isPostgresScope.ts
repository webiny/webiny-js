import type { Container } from "@webiny/feature/api";
import { KnexClient } from "~/feature/KnexClient/index.js";

/**
 * Whether the container's SQL connection is Postgres: the connection of the tenant scope's storage,
 * or of the schema setup the container was built for. `false` when the container has no SQL
 * connection at all (a scope on DynamoDB).
 *
 * Modules that only run on Postgres (`<HeadlessCmsPg />`, `<AcoPg />`) come with the project's
 * extensions, which register in every scope. A deploy whose default storage is SQLite or DynamoDB
 * and that declares an extra Postgres storage registers them only where this is `true`.
 */
export function isPostgresScope(container: Container): boolean {
    const clients = container.resolveAll(KnexClient);
    // `resolveAll` lists the root's first: the last one is the nearest, the one `resolve` returns.
    const client = clients[clients.length - 1];
    return client?.client.client?.dialect === "postgresql";
}
