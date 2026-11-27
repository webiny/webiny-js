import { createAbstraction } from "@webiny/feature/api";
import type { Container } from "@webiny/feature/api";

export interface ISqlScopeStorage {
    /**
     * Registers a part's storage in a tenant scope on a SQL storage, on the scope's connection and
     * table settings (`KnexClient`, `SqlSchemaConfig`), which the storage registered first.
     */
    register(container: Container): void | Promise<void>;
}

/**
 * A part of the API that keeps its data on whichever SQL storage a tenant runs on, added by the
 * transport rather than by the storage: the standalone server's login (credentials, reset codes).
 * Registered in the root, once per process. Every SQL storage, the default and each extra one,
 * registers all of them in each tenant scope it serves, after its own storage parts. A scope on a
 * storage that isn't SQL gets none.
 */
export const SqlScopeStorage = createAbstraction<ISqlScopeStorage>("Db/Sql/ScopeStorage");

export namespace SqlScopeStorage {
    export type Interface = ISqlScopeStorage;
}
