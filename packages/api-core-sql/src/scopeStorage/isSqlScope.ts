import type { Container } from "@webiny/feature/api";
import { SqlDialect } from "~/feature/SqlDialect/index.js";

/**
 * Whether the container has a SQL connection: the connection of the tenant scope's storage, or of
 * the schema setup the container was built for. `false` for a scope on a storage that is not SQL
 * (DynamoDB).
 *
 * Reads the `SqlDialect` every SQL storage registers with its connection. Modules that store through
 * any SQL connection (`<SelfHostedAuthSql />`) come with the project's extensions, which register in
 * every scope, and register only where this is `true`.
 */
export function isSqlScope(container: Container): boolean {
    return container.resolveAll(SqlDialect).length > 0;
}
