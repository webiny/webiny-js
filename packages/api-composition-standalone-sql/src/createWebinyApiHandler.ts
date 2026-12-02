/**
 * Webiny API handler for the standalone Node server transport on a SQL storage.
 *
 * Thin variant over the transport base (@webiny/api-composition-standalone): takes the storage
 * (`createSqliteStorage` from @webiny/api-storage-sqlite, or `createPgStorage` from
 * @webiny/api-storage-pg, each built from its connection). The identity provider comes from the
 * project's extensions (`<SelfHostedAuth />` with `<SelfHostedAuthSql />`, Okta, ...), like every
 * other module, so this package knows none of them.
 *
 * Extra storages (`storages`) are SQL storages built with an `id`: only the tenants whose
 * `settings.storage` names one run on it. Root and the tenant registry stay on the default storage.
 *
 * At start, before the server accepts a request, it runs every storage's schema setup
 * (`runSqlSchemaSetups`) on a container built the way a scope on that storage is, so the storage
 * and the modules among the project's extensions set up theirs. Then each storage is
 * schema-managed: no request checks for or creates tables.
 */
import type { Container } from "@webiny/di";
import { TenantStorageId } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import { runSqlSchemaSetups, type SqlStorage } from "@webiny/api-core-sql";
import { ApiRequestRegistration } from "@webiny/api-composition-core";
import {
    createWebinyApiHandler as createBaseHandler,
    type CreateWebinyApiHandlerConfig as BaseConfig
} from "@webiny/api-composition-standalone";

export type CreateSqlApiHandlerConfig = Pick<BaseConfig, "extensions"> & {
    /** The SQL storage of the API, built from its connection: the default storage, root's. */
    storage: SqlStorage;
    /**
     * Extra storages tenants can be placed on, each built with its own `id` (`createPgStorage`,
     * `createSqliteStorage`). A tenant runs on one when its `settings.storage` names it.
     */
    storages?: SqlStorage[];
};

/*
 * The default storage is the one without an id, each extra one has its own: a mix-up would put root
 * or a tenant on the wrong database, so it stops the server.
 */
const assertStorageIds = (storage: SqlStorage, storages: SqlStorage[]): void => {
    if (!TenantStorageId.from(storage.id).isDefault()) {
        throw new Error(
            `The API's storage is the default storage and takes no id, but it has the id "${storage.id}".`
        );
    }
    const seen = new Set<string>();
    for (const extra of storages) {
        if (TenantStorageId.from(extra.id).isDefault()) {
            throw new Error(
                `An extra storage needs an id of its own: "${TenantStorageId.DEFAULT.toString()}" is the default storage's.`
            );
        }
        if (seen.has(extra.id)) {
            throw new Error(`Two extra storages have the id "${extra.id}".`);
        }
        seen.add(extra.id);
    }
};

/**
 * What the handler puts in the root container, once per process: the default storage (the
 * connection and its settings, its `RequestStorage` and its schema setup runner) and each extra
 * storage (its backend and its runner).
 */
export function registerSqlApiRoot(
    container: Container,
    params: { storage: SqlStorage; storages?: SqlStorage[] }
): void {
    const storages = params.storages ?? [];
    assertStorageIds(params.storage, storages);
    params.storage.register(container);
    for (const extra of storages) {
        extra.register(container);
    }
}

export function createSqlApiHandler(config: CreateSqlApiHandlerConfig) {
    const { storage, storages } = config;

    return createBaseHandler({
        extensions: config.extensions,
        registerRootStorage: async container => {
            registerSqlApiRoot(container, { storage, storages });
            /*
             * Before the server takes traffic: `root` runs before the server is handed back to
             * listen. Each storage's setup container is built as a scope on that storage is
             * (`ApiRequestRegistration`), with the project's extensions, so their schema setup
             * steps (the login tables of `<SelfHostedAuthSql />`) run. Building it also registers
             * every extension once, so one that cannot start (a missing secret) stops the server
             * here, as does a missing module or a database that's down.
             */
            await runSqlSchemaSetups({
                root: container,
                request: container.resolve(ApiRequestRegistration)
            });
        }
    });
}
