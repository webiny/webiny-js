import { createAbstraction } from "@webiny/feature/api";
import type { Container } from "@webiny/di";

export interface IRequestStorage {
    /**
     * Registers the storage of a part of the API (core, audit logs, websockets, login) in a tenant
     * scope. Runs before any domain feature registers, so the features find it there.
     */
    register(container: Container): void | Promise<void>;
}

/**
 * The default storage's part of a tenant scope. A storage registers one implementation per part
 * that owns per-scope storage in the root container, once per process; the default storage's
 * backend (`TenantStorageBackend`) then registers all of them in every tenant scope on the default
 * storage, before the domain features. Several implementations can be registered: each part (the
 * SQL storage, the DynamoDB storage, the standalone server's login) brings its own.
 *
 * The root keeps only what the process shares (the connection or client, tables and entities), so
 * a scope's storage always comes from its own container, and a scope on another storage gets none
 * of the default storage's.
 */
export const RequestStorage = createAbstraction<IRequestStorage>("Core/RequestStorage");

export namespace RequestStorage {
    export type Interface = IRequestStorage;
}
