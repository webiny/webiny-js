import { createAbstraction } from "@webiny/feature/api";

/** The SQL database families the API runs on. */
export type SqlDialectName = "postgres" | "sqlite";

export interface ISqlDialect {
    /** The database family of the connection (`KnexClient`) registered next to it. */
    readonly name: SqlDialectName;
}

/**
 * Which database the SQL connection talks to. Registered with the connection (`SqlConnectionFeature`),
 * by the storage that knows it, so code that branches on the database never asks the driver.
 */
export const SqlDialect = createAbstraction<ISqlDialect>("Db/Sql/SqlDialect");

export namespace SqlDialect {
    export type Interface = ISqlDialect;
    export type Name = SqlDialectName;
}
