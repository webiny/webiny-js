import type { Container } from "@webiny/feature/api";
import { SqlDialect } from "~/feature/SqlDialect/index.js";
import { isSqlScope } from "./isSqlScope.js";

/**
 * Whether the container's SQL connection is Postgres: the connection of the tenant scope's storage,
 * or of the schema setup the container was built for. `false` when the container has no SQL
 * connection at all (a scope on DynamoDB).
 *
 * Reads the `SqlDialect` the storage registered with its connection. A scope on an extra storage
 * registers its own over the default storage's in the root, and `resolve` returns the nearest.
 *
 * Modules that only run on Postgres (`<HeadlessCmsPg />`, `<AcoPg />`) come with the project's
 * extensions, which register in every scope. A deploy whose default storage is SQLite or DynamoDB
 * and that declares an extra Postgres storage registers them only where this is `true`.
 */
export function isPostgresScope(container: Container): boolean {
    if (!isSqlScope(container)) {
        return false;
    }
    return container.resolve(SqlDialect).name === "postgres";
}
