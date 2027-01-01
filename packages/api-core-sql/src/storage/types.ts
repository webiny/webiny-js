import type { Knex } from "knex";
import type { Container } from "@webiny/feature/api";

/**
 * The SQL storage of the Webiny API, built from a connection (`createSqliteStorage`,
 * `createPgStorage`) and handed to a transport (the standalone server, AWS Lambda). It holds no
 * engine settings beyond its own; modules with settings (the Postgres CMS) come with the project's
 * extensions.
 */
export interface SqlStorage {
    /**
     * The storage's id, which the tenants on it name in `settings.storage`: `default` for a main
     * storage, its declared id for a tenant storage.
     */
    readonly id: string;
    /** Whether it is the deploy's default storage, which holds root and every tenant's record. */
    readonly isDefault: boolean;
    /** The connection the storage runs on. */
    readonly knex: Knex;
    /** The prefix of every table the storage uses. */
    readonly tableNamePrefix?: string;
    /**
     * Registers the storage in the transport's root container, once per process, with its
     * `SqlSchemaSetupRunner`. The transport runs the setups before the API takes traffic
     * (`runSqlSchemaSetups`); once a storage's ran, it is schema-managed: no part checks for or
     * creates tables at runtime.
     *
     * The default storage registers its connection and settings (`SqlConnectionFeature`) and a
     * `RequestStorage` that registers its parts (core, audit logs, websockets) in each scope on the
     * default storage. An extra storage registers a `TenantStorageBackend` instead, which registers
     * its connection, settings and parts (all but websockets, which are root's data) in each scope
     * on it; the root holds none of them.
     */
    register(container: Container): void;
}
